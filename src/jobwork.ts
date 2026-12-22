import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { TraceSink } from "@future-agi/omega-core";
import type { CodeBase } from "./code.ts";
import type { Config } from "./config.ts";
import { readJson, type SafeFiles } from "./files.ts";
import { type GateTimes, waitForGate } from "./gate.ts";
import { type GitHub, GitHubError, type NewFile } from "./github.ts";
import type { Job } from "./jobs.ts";
import { ruleName } from "./messages.ts";
import type { Models } from "./models.ts";
import { type Plan, readTargetFile, taskText } from "./planner.ts";
import { prBody, prTitle } from "./pr.ts";
import { readSteps, stepsToMarkdown } from "./reasoning.ts";
import type { Redact } from "./redact.ts";
import { askSkeptic, reviewPrompt } from "./reviewers.ts";
import { changeProblems } from "./rules.ts";
import type { Sandbox } from "./sandbox.ts";
import type { Rule, SonarClient } from "./sonar.ts";
import type { JobRecord, StateFile } from "./state.ts";
import type { Decision, Tirion, TirionRun } from "./tirion.ts";
import type { Ending, JobSteps, Pr, Stage, Verdict } from "./workflow.ts";

export class LimitReached extends Error {}

export type Note = (
  agent: string,
  type: string,
  message: string,
  job?: Pick<Job, "id" | "path" | "rule">,
  data?: unknown,
) => void;

export interface JobWorkDeps {
  config: Config;
  sonar: SonarClient;
  /** Null when nothing may leave this computer. */
  github: GitHub | null;
  models: Models;
  tirion: Tirion;
  code: CodeBase;
  sandbox: Sandbox;
  state: StateFile;
  files: SafeFiles;
  redact: Redact;
  note: Note;
  trace: TraceSink;
  candidates: Job[];
  rules: Map<string, Rule>;
  runDir: string;
  /** Part of every branch name, so two nights never share one. */
  runName: string;
  gateTimes: GateTimes;
  /** True when this turn goes on after a crash or an error. */
  continued: boolean;
}

const pass = (number: number): Stage => ({ number, ok: true, retry: true, by: "", problem: "" });

/** Everything the workflow's steps do for one job. A step may run twice, so each looks first at what exists. */
export class JobWork implements JobSteps {
  private readonly deps: JobWorkDeps;

  constructor(deps: JobWorkDeps) {
    this.deps = deps;
  }

  private job(plan: Plan): Job {
    const job = this.deps.candidates.find((item) => item.id === plan.job);
    if (!job) throw new Error(`Unknown job ${plan.job}`);
    return job;
  }

  private places(job: Job, number: number) {
    const dir = join(this.deps.runDir, "jobs", job.id);
    const tryDir = join(dir, `try-${number}`);
    return {
      copy: join(dir, "copy"),
      tryDir,
      filesDir: join(tryDir, "files"),
      diffFile: join(tryDir, "change.diff"),
    };
  }

  private record(change: (record: JobRecord) => void): void {
    this.deps.state.update(({ jobs }) => {
      const record = jobs.findLast((job) => job.outcome === null);
      if (record) change(record);
    });
  }

  planned(plan: Plan): void {
    const job = this.job(plan);
    const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);
    this.deps.state.update(({ jobs, usdByAgent }) => {
      if (jobs.at(-1)?.id === job.id) return;
      // The Planner was paid before the job was known.
      const planning = sum(Object.values(usdByAgent)) - sum(jobs.map((item) => item.omegaUsd));
      jobs.push({
        id: job.id,
        path: job.path,
        rule: job.rule,
        severity: job.severity,
        issues: job.issues.map((issue) => issue.key),
        outcome: null,
        step: "planned",
        why: plan.why,
        plan: plan.change,
        review: "",
        tries: 0,
        refusals: [],
        pr: null,
        mergeSha: null,
        omegaUsd: planning,
        startedAt: Date.now(),
        endedAt: null,
      });
    });
    const what = plan.action === "fix" ? "picked" : "left alone";
    this.deps.note("planner", "plan", `${what}: ${plan.why}`, job, plan);
  }

  async fix(plan: Plan, number: number, feedback: string): Promise<Stage> {
    const { code, files, rules } = this.deps;
    const job = this.job(plan);
    const { copy, tryDir } = this.places(job, number);
    await mkdir(tryDir, { recursive: true });
    if (number === 1) await code.makeCopy(copy);
    else if (this.deps.continued) await this.restoreCopy(job, number, copy);
    this.record((record) => {
      record.step = "tirion";
      record.tries = number;
    });
    const taskFile = join(tryDir, "task.md");
    files.text(taskFile, taskText(job, plan, rules.get(job.rule), feedback));
    try {
      const run = await this.askTirion(job, number, { taskFile, copy, dir: tryDir });
      return { ...pass(number), ok: run.ok, by: "tirion", problem: run.problem };
    } catch (error) {
      if (!(error instanceof LimitReached)) throw error;
      return { number, ok: false, retry: false, by: "limit", problem: error.message };
    }
  }

  /** A crash in the middle of a try leaves half an edit. So start from the end of the try before it. */
  private async restoreCopy(job: Job, number: number, copy: string): Promise<void> {
    await this.deps.code.makeCopy(copy);
    for (let earlier = number - 1; earlier > 0; earlier--) {
      const { diffFile } = this.places(job, earlier);
      if (!existsSync(diffFile)) continue;
      if (readFileSync(diffFile, "utf8")) await this.deps.code.applyDiff(copy, diffFile);
      return;
    }
  }

  private async askTirion(
    job: Job,
    number: number,
    task: { taskFile: string; copy: string; dir: string },
  ): Promise<TirionRun> {
    const { config, state, note } = this.deps;
    const started = Date.now();
    const run = await this.deps.tirion({
      ...task,
      beforeStart: (sessionId) => {
        const limit = config.budget.tirionRuns;
        if (state.value.tirionRuns >= limit) {
          throw new LimitReached(`The limit of ${limit} Tirion runs is reached`);
        }
        state.update((s) => {
          s.tirionRuns += 1;
          s.activeSession = sessionId;
        });
        const data = { try: number, session: sessionId, tirionRuns: state.value.tirionRuns };
        note("tirion", "start", `try ${number} started`, job, data);
      },
      neverStarted: () => {
        state.update((s) => {
          s.tirionRuns -= 1;
          s.activeSession = null;
        });
        note("tirion", "waiting", "could not reach its model, trying again later", job);
      },
    });
    const reasoning = this.saveReasoning(job, number, run, task.dir);
    state.update((s) => {
      s.activeSession = null;
      const usd = run.usage?.estimatedUsd ?? null;
      if (usd === null) s.tirionUnknown += 1;
      else s.tirionUsd += usd;
    });
    const seconds = Math.round((Date.now() - started) / 1000);
    const message = run.ok
      ? `try ${number} finished in ${seconds}s`
      : `try ${number} failed: ${run.problem}`;
    const { usage, decision } = run;
    const data = { try: number, seconds, usage, decision, reasoning };
    note("tirion", run.ok ? "change" : "failed", message, job, data);
    return run;
  }

  /** Losing the reasoning is a pity, but never a reason to lose the fix. */
  private saveReasoning(job: Job, number: number, run: TirionRun, dir: string): string {
    const { files, note, redact } = this.deps;
    files.json(join(dir, "decision.json"), run.decision ?? { missing: true });
    try {
      if (run.session === null) throw new Error("Tirion's session could not be exported");
      const steps = readSteps(run.session, redact);
      files.json(join(dir, "reasoning.json"), steps);
      const title = `How Tirion worked on ${job.path}, ${ruleName(job.rule)}, try ${number}`;
      files.text(join(dir, "reasoning.md"), stepsToMarkdown(title, steps));
      return `${steps.length} steps`;
    } catch (error) {
      note("crew", "warning", `Reasoning is missing: ${(error as Error).message}`, job);
      return "missing";
    }
  }

  async check(plan: Plan, number: number): Promise<Stage & { prompt: string }> {
    const { code, note } = this.deps;
    const job = this.job(plan);
    const { copy, filesDir, diffFile } = this.places(job, number);
    this.record((record) => {
      record.step = "checks";
    });
    const change = await code.readChange(copy, filesDir);
    await writeFile(diffFile, change.diff);
    const problems = changeProblems(change, job.path);
    if (problems.length === 0) problems.push(...(await this.testAndLint(filesDir)));
    const ok = problems.length === 0;
    if (ok) note("checks", "checks", "tests, lint and limits passed", job, { try: number });
    return {
      ...pass(number),
      ok,
      by: "checks",
      problem: problems.join("\n"),
      prompt: ok ? reviewPrompt(job, plan, change.diff, this.changedFile(job, filesDir)) : "",
    };
  }

  private async testAndLint(filesDir: string): Promise<string[]> {
    const { test, lint } = this.deps.config.target;
    for (const command of [lint, test]) {
      const result = await this.deps.sandbox.test(command, filesDir);
      if (!result.ok) return [`"${command}" failed:\n${result.output}`];
    }
    return [];
  }

  private changedFile(job: Job, filesDir: string): string {
    return readTargetFile(filesDir, job.path) ?? "";
  }

  approved(plan: Plan, reason: string): void {
    this.record((record) => {
      record.step = "skeptic";
      record.review = reason;
    });
    this.deps.note("reviewer", "approved", `approved: ${reason}`, this.job(plan));
  }

  async skeptic(plan: Plan, number: number): Promise<Stage> {
    const { models, trace, note } = this.deps;
    const job = this.job(plan);
    const { diffFile, filesDir } = this.places(job, number);
    const input = {
      job,
      plan,
      diff: readFileSync(diffFile, "utf8"),
      file: this.changedFile(job, filesDir),
    };
    const broken = await askSkeptic(models.strong, input, trace);
    if (broken === null) note("skeptic", "approved", "found no case that breaks it", job);
    return { ...pass(number), ok: broken === null, by: "skeptic", problem: broken ?? "" };
  }

  async publish(plan: Plan, number: number): Promise<Pr | null> {
    const { github, config, state, code, files, redact, note } = this.deps;
    if (!github) return null;
    const job = this.job(plan);
    const { tryDir, filesDir } = this.places(job, number);
    const saved = join(tryDir, "pr.json");
    const before = readJson<Pr>(saved);
    if (before) return before;

    this.record((record) => {
      record.step = "pull request";
    });
    const branch = `debt-crew/${job.id}-${this.deps.runName}`;
    const title = redact(prTitle(job));
    const review = state.value.jobs.at(-1)?.review ?? "";
    const decision = readJson<Decision>(join(tryDir, "decision.json"));
    const body = redact(
      prBody({
        job,
        plan,
        decision: decision?.changed ? decision : null,
        review,
        project: config.target.sonarProject,
      }),
    );
    const message = `${title}\n\nMade by Debt Crew. Tirion wrote the change.`;
    const sha = await github.commit(code.commit, await newFiles(filesDir), message);
    await github.setBranch(branch, sha);
    const existing = await github.findPr(branch);
    if (existing) await github.updateBody(existing.number, body);
    const base = (await github.info()).defaultBranch;
    const pr = existing ?? (await github.openDraft({ branch, base, title, body }));
    const result = { number: pr.number, url: pr.url, sha };
    files.json(saved, result);
    this.record((record) => {
      record.pr = { number: pr.number, url: pr.url };
    });
    const what = existing ? "updated" : "opened";
    note("crew", "pr", `${what} draft pull request ${pr.number}`, job, result);
    return result;
  }

  async waitForGate(plan: Plan, number: number, pr: Pr | null): Promise<Stage> {
    const { github, sonar, config, note } = this.deps;
    if (!github || !pr) return pass(number);
    const job = this.job(plan);
    this.record((record) => {
      record.step = "waiting for CI and SonarQube";
    });
    const project = config.target.sonarProject;
    const report = await waitForGate(github, sonar, project, pr, this.deps.gateTimes);
    if (report.ok) note("sonar", "gate", "CI passed, quality gate passed", job, pr);
    const { ok, retry, by, problems } = report;
    return { number, ok, retry, by, problem: problems.join("\n") };
  }

  refused(plan: Plan, stage: Stage): void {
    const reason = this.deps.redact(stage.problem);
    this.record((record) => {
      record.refusals.push({ by: stage.by, reason });
    });
    const data = { try: stage.number, by: stage.by, problem: stage.problem };
    this.deps.note(stage.by, "refused", `refused: ${reason.slice(0, 400)}`, this.job(plan), data);
  }

  async finish(plan: Plan | null, verdict: Verdict | null, pr: Pr | null): Promise<Ending> {
    const tries = verdict?.tries ?? 0;
    if (!plan) throw new Error("The Planner gave no usable answer");
    if (plan.action === "leave") return { outcome: "needs-you", why: plan.why, tries };
    if (!verdict?.passed) {
      const why = `Not fixed after ${tries} ${tries === 1 ? "try" : "tries"}. ${verdict?.feedback ?? ""}`;
      return { outcome: "needs-you", why, tries };
    }
    const { github, config, state } = this.deps;
    if (!github || !pr) return { outcome: "fixed", why: plan.why, tries };
    if (config.merge === "never" || state.value.mergingStopped !== null) {
      return { outcome: "ready", why: plan.why, tries };
    }
    return { ...(await this.merge(github, this.job(plan), plan, pr)), tries };
  }

  private async merge(
    github: GitHub,
    job: Job,
    plan: Plan,
    { number, sha }: Pr,
  ): Promise<Omit<Ending, "tries">> {
    const { note } = this.deps;
    const current = await github.pr(number);
    let mergeSha = current.mergeSha;
    if (!mergeSha) {
      try {
        mergeSha = await github.merge(current, sha);
      } catch (error) {
        const refused = error instanceof GitHubError && [405, 409, 422].includes(error.status);
        if (!refused) throw error;
        return { outcome: "ready", why: `${plan.why} Not merged: ${error.message}` };
      }
      note("crew", "merged", `merged pull request ${number}`, job, { number, mergeSha });
    }
    const merged = mergeSha;
    this.record((record) => {
      record.mergeSha = merged;
      record.step = "waiting for SonarQube to scan main";
    });
    await this.watchMainCi(github, merged);
    const keys = job.issues.map((issue) => issue.key);
    const result = await this.confirm(github, merged, keys);
    if (result === "closed") {
      note("sonar", "closed", `${keys.length} issues closed on main`, job);
      return { outcome: "closed", why: plan.why };
    }
    if (result === "open") {
      return { outcome: "needs-you", why: "Merged, but SonarQube still shows the issue as open" };
    }
    return { outcome: "merged", why: `${plan.why} SonarQube has not scanned main yet.` };
  }

  private stopMerging(reason: string): void {
    this.deps.state.update((state) => {
      state.mergingStopped ??= reason;
    });
    this.deps.note("crew", "merging-stopped", `No more merges tonight: ${reason}`);
  }

  private async watchMainCi(github: GitHub, sha: string): Promise<void> {
    const { pollMs, startMs, limitMs } = this.deps.gateTimes;
    const started = Date.now();
    while (Date.now() - started < limitMs) {
      const checks = await github.checks(sha);
      if (checks.failed.length > 0) {
        const names = checks.failed.map((check) => check.name).join(", ");
        this.stopMerging(`CI failed on main after a merge (${names})`);
        return;
      }
      if (checks.total > 0 && checks.pending === 0) return;
      if (checks.total === 0 && Date.now() - started > startMs) return;
      await sleep(pollMs);
    }
  }

  /** Whether SonarQube scanned a `main` that has this merge, and closed the issues there. */
  async confirm(
    github: GitHub,
    mergeSha: string,
    keys: string[],
    limitMs = this.deps.gateTimes.limitMs,
  ): Promise<"closed" | "open" | "unknown"> {
    const { sonar, config, state, gateTimes } = this.deps;
    const project = config.target.sonarProject;
    const started = Date.now();
    let looks = 0;
    do {
      const main = await sonar.mainState(project);
      if (main.sha && (await github.contains(main.sha, mergeSha))) {
        if (main.gate === "ERROR" && state.value.before.gate !== "ERROR") {
          this.stopMerging("SonarQube's gate failed on main after a merge");
        }
        if ((await sonar.notClosed(project, keys)).length === 0) return "closed";
        // The search can lag a little behind the scan.
        looks += 1;
        if (looks >= 4) return "open";
      }
      await sleep(Math.min(gateTimes.pollMs, limitMs));
    } while (Date.now() - started < limitMs);
    return looks > 0 ? "open" : "unknown";
  }
}

async function newFiles(dir: string): Promise<NewFile[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const file = join(entry.parentPath, entry.name);
        const executable = ((await stat(file)).mode & 0o100) !== 0;
        const mode = executable ? "100755" : "100644";
        return { path: relative(dir, file), mode, content: readFileSync(file) };
      }),
  );
}
