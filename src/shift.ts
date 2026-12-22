import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createProviderFromModel, FileTraceSink, type ModelProvider } from "@future-agi/omega-core";
import { CodeBase } from "./code.ts";
import type { Config } from "./config.ts";
import { RunLog } from "./events.ts";
import { type Exec, exec } from "./exec.ts";
import type { Job } from "./jobs.ts";
import {
  MAX_CANDIDATES,
  PLANNER_MODEL,
  plannerPrompt,
  readTargetFile,
  taskText,
} from "./planner.ts";
import { loadQueue } from "./preview.ts";
import { readSteps, stepsToMarkdown } from "./reasoning.ts";
import { type Redact, redactDeep } from "./redact.ts";
import { changeProblems, isProtected } from "./rules.ts";
import { createSandbox, type Sandbox } from "./sandbox.ts";
import type { SonarClient } from "./sonar.ts";
import { createTirion, type Tirion, type TirionRun } from "./tirion.ts";
import { type FixTry, type JobResult, runJob } from "./workflow.ts";

const MAX_LEFT_ALONE = 10;

export class LimitReached extends Error {}

export interface ShiftDeps {
  config: Config;
  sonar: SonarClient;
  redact: Redact;
  runDir: string;
  /** Replaced in tests. */
  run?: Exec;
  provider?: ModelProvider;
  tirion?: Tirion;
  sandbox?: Sandbox;
  cloneUrl?: string;
  onLine?: (line: string) => void;
}

/** One night. Holds what the jobs share: the code, the sandbox, the log and the limits. */
export class Shift {
  private readonly deps: ShiftDeps;
  private readonly log: RunLog;
  private readonly provider: ModelProvider;
  private readonly tirion: Tirion;
  private tirionRuns = 0;

  constructor(deps: ShiftDeps) {
    this.deps = deps;
    this.log = new RunLog(deps.runDir, deps.redact);
    this.provider =
      deps.provider ??
      createProviderFromModel(PLANNER_MODEL, { providerDefaults: false, totalTimeoutMs: 300_000 });
    this.tirion = deps.tirion ?? createTirion(deps.run ?? exec);
  }

  private note(agent: string, type: string, message: string, job?: Job, data?: unknown): void {
    const about = job ? { job: job.id, subject: `${job.path} ${ruleName(job)}` } : {};
    this.log.add({ agent, type, message, ...about, ...(data === undefined ? {} : { data }) });
    this.deps.onLine?.(
      `${agent.padEnd(9)} ${job ? `${job.path} ${ruleName(job)}  ` : ""}${message}`,
    );
  }

  private async save(file: string, content: string): Promise<void> {
    await writeFile(`${file}.tmp`, this.deps.redact(content));
    await rename(`${file}.tmp`, file);
  }

  private async saveJson(file: string, value: unknown): Promise<void> {
    const clean = redactDeep(value, this.deps.redact);
    await writeFile(`${file}.tmp`, `${JSON.stringify(clean, null, 2)}\n`);
    await rename(`${file}.tmp`, file);
  }

  /** Works until one job was handed to Tirion, and returns how it ended. Null when no job is left. */
  async runOne(): Promise<JobResult | null> {
    const { config, sonar, runDir } = this.deps;
    const run = this.deps.run ?? exec;
    await this.saveJson(join(runDir, "settings.json"), config);
    const queue = await loadQueue(config, sonar);
    this.note("sonar", "queue", `${queue.total} open issues match, in ${queue.jobs.length} jobs`);

    const url = this.deps.cloneUrl ?? `https://github.com/${config.target.repo}.git`;
    const code = await CodeBase.clone(run, url, join(runDir, "code"));
    this.note("crew", "code", `Copied ${config.target.repo} at ${code.commit.slice(0, 10)}`);

    let jobs = queue.jobs.filter((job) => this.canBeFixed(job, code.dir));
    if (jobs.length === 0) return null;

    const sandbox = this.deps.sandbox ?? (await createSandbox(run, code, config.target, runDir));
    for (const command of [config.target.test, config.target.lint]) {
      const result = await sandbox.test(command, null);
      if (!result.ok) {
        throw new Error(`"${command}" already fails before any change:\n${result.output}`);
      }
    }
    this.note("checks", "baseline", "Tests and lint pass on the untouched code");

    for (let turn = 0; turn < MAX_LEFT_ALONE && jobs.length > 0; turn++) {
      const result = await this.oneTurn(jobs, code, sandbox, turn + 1);
      if (result.tries > 0) return result;
      jobs = jobs.filter((job) => job.id !== result.job);
    }
    return null;
  }

  private canBeFixed(job: Job, root: string): boolean {
    let why = "";
    if (isProtected(job.path)) why = "The crew may not change this file";
    else if (readTargetFile(root, job.path) === null) why = "This file is not in the code any more";
    if (why) this.note("crew", "needs-you", why, job);
    return why === "";
  }

  private async oneTurn(
    jobs: Job[],
    code: CodeBase,
    sandbox: Sandbox,
    turn: number,
  ): Promise<JobResult> {
    const { config, sonar, runDir } = this.deps;
    const candidates = jobs.slice(0, MAX_CANDIDATES);
    const rules = await sonar.rules(
      config.target.sonarProject,
      candidates.map((job) => job.rule),
    );
    const turnDir = join(runDir, "turns", String(turn));
    await mkdir(turnDir, { recursive: true });
    const traces = new FileTraceSink(join(turnDir, "traces.json"));
    const find = (id: string): Job => {
      const job = candidates.find((item) => item.id === id);
      if (!job) throw new Error(`Unknown job ${id}`);
      return job;
    };
    const places = (id: string, number: number) => {
      const dir = join(runDir, "jobs", id);
      return { copy: join(dir, "copy"), tryDir: join(dir, `try-${number}`) };
    };

    const result = await runJob({
      provider: this.provider,
      candidates,
      prompt: plannerPrompt(candidates, rules, code.dir),
      maxRepairTries: config.maxRepairTries,
      trace: (event) => traces.record(redactDeep(event, this.deps.redact) as typeof event),
      saveCheckpoint: (checkpoint) => this.saveJson(join(turnDir, "checkpoint.json"), checkpoint),
      onPlan: (plan) => {
        const what = plan.action === "fix" ? "picked" : "left alone";
        this.note("planner", "plan", `${what}: ${plan.why}`, find(plan.job), plan);
      },
      steps: {
        fix: async (plan, number, feedback) => {
          const job = find(plan.job);
          const { copy, tryDir } = places(job.id, number);
          await mkdir(tryDir, { recursive: true });
          if (number === 1) await code.makeCopy(copy);
          const taskFile = join(tryDir, "task.md");
          await this.save(taskFile, taskText(job, plan, rules.get(job.rule), feedback));
          return this.fix(job, number, taskFile, copy, tryDir);
        },
        check: async (plan, number) => {
          const job = find(plan.job);
          const { copy, tryDir } = places(job.id, number);
          const problems = await this.check(job, code, sandbox, copy, tryDir);
          const message = problems.length === 0 ? "all passed" : `refused: ${problems.join(" ")}`;
          this.note("checks", "checks", message.slice(0, 400), job, { try: number, problems });
          return problems;
        },
      },
    });
    const outcome = result.result === "fixed" ? `fixed, try ${result.tries}` : "needs you";
    this.note(
      "crew",
      result.result,
      `${outcome}: ${result.why.slice(0, 400)}`,
      find(result.job),
      result,
    );
    return result;
  }

  private async fix(
    job: Job,
    number: number,
    taskFile: string,
    copy: string,
    tryDir: string,
  ): Promise<FixTry> {
    const started = Date.now();
    const run = await this.tirion({
      taskFile,
      copy,
      dir: tryDir,
      beforeStart: (sessionId) => {
        if (this.tirionRuns >= this.deps.config.budget.tirionRuns) {
          throw new LimitReached(`The limit of ${this.tirionRuns} Tirion runs is reached`);
        }
        this.tirionRuns += 1;
        this.note("tirion", "start", `try ${number} started`, job, {
          try: number,
          session: sessionId,
          tirionRuns: this.tirionRuns,
        });
      },
    });
    const thought = await this.saveReasoning(job, number, run, tryDir);
    const seconds = Math.round((Date.now() - started) / 1000);
    const message = run.ok
      ? `try ${number} finished in ${seconds}s`
      : `try ${number} failed: ${run.problem}`;
    this.note("tirion", run.ok ? "change" : "failed", message, job, {
      try: number,
      seconds,
      usage: run.usage,
      decision: run.decision,
      reasoning: thought,
    });
    return { number, ok: run.ok, problem: run.problem };
  }

  /** Losing the reasoning is a pity, but never a reason to lose the fix. */
  private async saveReasoning(
    job: Job,
    number: number,
    run: TirionRun,
    dir: string,
  ): Promise<string> {
    await this.saveJson(join(dir, "decision.json"), run.decision ?? { missing: true });
    try {
      if (run.session === null) throw new Error("Tirion's session could not be exported");
      const steps = readSteps(run.session, this.deps.redact);
      await this.saveJson(join(dir, "reasoning.json"), steps);
      const title = `How Tirion worked on ${job.path}, ${ruleName(job)}, try ${number}`;
      await this.save(join(dir, "reasoning.md"), stepsToMarkdown(title, steps));
      return `${steps.length} steps`;
    } catch (error) {
      this.note("crew", "warning", `Reasoning is missing: ${(error as Error).message}`, job);
      return "missing";
    }
  }

  private async check(
    job: Job,
    code: CodeBase,
    sandbox: Sandbox,
    copy: string,
    tryDir: string,
  ): Promise<string[]> {
    const { test, lint } = this.deps.config.target;
    const filesDir = join(tryDir, "files");
    const change = await code.readChange(copy, filesDir);
    await writeFile(join(tryDir, "change.diff"), change.diff);
    const problems = changeProblems(change, job.path);
    if (problems.length > 0) return problems;
    for (const command of [lint, test]) {
      const result = await sandbox.test(command, filesDir);
      if (!result.ok) return [`"${command}" failed:\n${result.output}`];
    }
    return [];
  }
}

const ruleName = (job: Job): string => job.rule.slice(job.rule.indexOf(":") + 1);
