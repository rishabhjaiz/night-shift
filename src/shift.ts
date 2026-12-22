import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  type AgentWorkflowCheckpoint,
  FileTraceSink,
  type TraceEvent,
  type TraceSink,
} from "@future-agi/omega-core";
import { CodeBase } from "./code.ts";
import type { Config } from "./config.ts";
import { RunLog, readEvents } from "./events.ts";
import { type Exec, exec, stopLeftover } from "./exec.ts";
import { readJson, SafeFiles } from "./files.ts";
import { GATE_TIMES, type GateTimes } from "./gate.ts";
import type { GitHub } from "./github.ts";
import type { Job } from "./jobs.ts";
import { JobWork, type Note } from "./jobwork.ts";
import {
  jobMessage,
  restartMessage,
  ruleName,
  startMessage,
  summaryMessage,
  withOutcome,
} from "./messages.ts";
import { budgetModels, type Models, realModels, type Trouble } from "./models.ts";
import { MAX_CANDIDATES, plannerPrompt, readTargetFile } from "./planner.ts";
import { loadQueue } from "./preview.ts";
import { type Redact, redactDeep } from "./redact.ts";
import { reportMarkdown, writeWords } from "./report.ts";
import { isProtected } from "./rules.ts";
import { createSandbox, type Sandbox } from "./sandbox.ts";
import { type SlackClient, SlackThread } from "./slack.ts";
import type { Rule, SonarClient } from "./sonar.ts";
import { type JobRecord, type NightState, type Outcome, StateFile } from "./state.ts";
import { createTirion, type Tirion, TirionUnavailable } from "./tirion.ts";
import { type Ending, runJob } from "./workflow.ts";

const MINUTE = 60_000;
const MAX_ERRORS_IN_A_ROW = 3;

export interface Pauses {
  /** Between tries when a service is down. Together about 3 hours. */
  outage: number[];
  error: number[];
}
const PAUSES: Pauses = {
  outage: [1, 5, 15, 30, 30, 30, 30, 30].map((minutes) => minutes * MINUTE),
  error: [MINUTE, 5 * MINUTE],
};

export interface ShiftDeps {
  config: Config;
  sonar: SonarClient;
  /** Null: nothing leaves this computer. */
  github: GitHub | null;
  slack: SlackClient | null;
  redact: Redact;
  /** A folder with a `state.json` is a night to go on with. */
  runDir: string;
  /** Replaced in tests. */
  models?: Models;
  run?: Exec;
  tirion?: Tirion;
  sandbox?: Sandbox;
  cloneUrl?: string;
  gateTimes?: GateTimes;
  pauses?: Pauses;
  onLine?: (line: string) => void;
}

/** What a turn needs to go on after a crash. */
interface Turn {
  prompt: string;
  jobs: Job[];
  rules: [string, Rule][];
}

/** One night. */
export class Shift {
  private readonly deps: ShiftDeps;
  private readonly run: Exec;
  private readonly log: RunLog;
  private readonly files: SafeFiles;
  private readonly slack: SlackThread;
  private readonly tirion: Tirion;
  private readonly gateTimes: GateTimes;
  private readonly pauses: Pauses;
  private readonly runName: string;
  private state!: StateFile;
  private models!: Models;
  private traceFile: FileTraceSink | null = null;
  private code: CodeBase | null = null;
  private sandbox: Sandbox | null = null;
  /** True after a merge, when main has moved on. */
  private codeIsOld = false;
  private trouble: Trouble | null = null;

  constructor(deps: ShiftDeps) {
    this.deps = deps;
    this.run = deps.run ?? exec;
    this.log = new RunLog(deps.runDir, deps.redact);
    this.files = new SafeFiles(deps.redact);
    this.slack = new SlackThread(
      join(deps.runDir, "slack.json"),
      deps.slack,
      deps.redact,
      (message) => this.note("slack", "warning", `${message}. Messages wait and are sent later`),
    );
    this.tirion = deps.tirion ?? createTirion(this.run);
    this.gateTimes = deps.gateTimes ?? GATE_TIMES;
    this.pauses = deps.pauses ?? PAUSES;
    this.runName = basename(deps.runDir).replaceAll(/\D/g, "").slice(0, 14) || "run";
  }

  private readonly note: Note = (agent, type, message, job, data) => {
    const subject = job ? `${job.path} ${ruleName(job.rule)}` : "";
    const about = job ? { job: job.id, subject } : {};
    this.log.add({ agent, type, message, ...about, ...(data === undefined ? {} : { data }) });
    this.deps.onLine?.(`${agent.padEnd(9)} ${subject ? `${subject}  ` : ""}${message}`);
  };

  private path(...parts: string[]): string {
    return join(this.deps.runDir, ...parts);
  }

  /** Adds a picture of the dashboard to tonight's thread. */
  sendPicture(file: string, title: string): void {
    this.slack.add(title, "thread", file);
  }

  /** Works until the night is over. With `once`, until one job was handed to Tirion. */
  async work(once = false): Promise<NightState> {
    const stateFile = this.path("state.json");
    if (existsSync(stateFile)) await this.goOn(new StateFile(stateFile));
    else await this.start(stateFile);

    let errors = 0;
    while (this.state.value.stopReason === null) {
      const reason = this.limitReached();
      if (reason) {
        this.stop(reason);
        break;
      }
      const job = await this.oneTurn();
      if (job === "none") {
        this.stop("no matching issues are left");
        break;
      }
      errors = job.outcome === "error" ? errors + 1 : 0;
      if (this.trouble === "budget") this.stop(this.budgetText());
      else if (errors >= MAX_ERRORS_IN_A_ROW)
        this.stop(`${errors} jobs in a row ended in an error`);
      else if (once && job.tries > 0) this.stop("one job was asked for");
    }
    if (this.state.value.endedAt === null) await this.end();
    return this.state.value;
  }

  private budgetText(): string {
    return `the Omega budget of $${this.deps.config.budget.omegaUsd} is used up`;
  }

  private limitReached(): string | null {
    const { value } = this.state;
    // A job that was cut off is finished first.
    if (value.turnActive) return null;
    const { tirionRuns } = this.deps.config.budget;
    if (Date.now() >= value.stopAt) return "the time is up";
    if (value.tirionRuns >= tirionRuns) return `the limit of ${tirionRuns} Tirion runs is reached`;
    return null;
  }

  private stop(reason: string): void {
    this.state.update((state) => {
      state.stopReason = reason;
    });
    this.note("crew", "stop", `Stopping: ${reason}`);
    if (/budget|limit/.test(reason)) this.slack.add(`*Limit reached:* ${reason}`, "both");
  }

  private async start(stateFile: string): Promise<void> {
    const { config, sonar, github } = this.deps;
    const project = config.target.sonarProject;
    if (github && !(await github.info()).canPush) {
      throw new Error(`Your GitHub login may not push to ${config.target.repo}`);
    }
    const queue = await loadQueue(config, sonar);
    this.note("sonar", "queue", `${queue.total} open issues match, in ${queue.jobs.length} jobs`);
    const { gate } = await sonar.mainState(project);
    const before = { open: await sonar.openCount(project), gate };
    await this.getCode(true);

    const startedAt = Date.now();
    this.files.json(this.path("settings.json"), config);
    this.state = new StateFile(stateFile, {
      repo: config.target.repo,
      project,
      local: github === null,
      startedAt,
      stopAt: startedAt + config.stopAfterMs,
      endedAt: null,
      stopReason: null,
      turn: 0,
      turnActive: false,
      jobs: [],
      activeSession: null,
      tirionRuns: 0,
      tirionUsd: 0,
      tirionUnknown: 0,
      spend: { inputTokens: 0, outputTokens: 0, totalTokens: 0, usd: 0 },
      usdByAgent: {},
      mergingStopped: null,
      before,
      after: null,
      restarts: [],
    });
    this.useModels();
    this.slack.add(startMessage(config, queue.total, queue.jobs.length), "channel");
  }

  private async goOn(state: StateFile): Promise<void> {
    if (state.value.endedAt !== null) throw new Error("This night is over already");
    this.state = state;
    const last = readEvents(this.path("events.jsonl")).at(-1);
    const restart = {
      lastSeen: last?.time ?? new Date(state.value.startedAt).toISOString(),
      at: new Date().toISOString(),
      step: last ? [last.agent, last.subject, last.message].filter(Boolean).join(" ") : "start",
    };
    const session = state.value.activeSession;
    const stopped = session ? await stopLeftover(this.run, session) : 0;
    state.update((s) => {
      s.restarts.push(restart);
      s.activeSession = null;
    });
    const also = stopped > 0 ? ". Stopped the Tirion run that was left over" : "";
    this.note("crew", "restart", `Continued after a stop${also}`, undefined, restart);
    this.useModels();
    if (this.deps.config.slack?.updates !== "summary_only") {
      this.slack.add(restartMessage(restart), "thread");
    }
  }

  private useModels(): void {
    const models = this.deps.models ?? realModels();
    const limit = this.deps.config.budget.omegaUsd;
    this.models = budgetModels(models, limit, this.state, (kind, message) => {
      this.trouble = kind;
      this.note(
        "crew",
        "warning",
        kind === "budget" ? this.budgetText() : `Model call: ${message}`,
      );
    });
  }

  /** Takes a fresh copy of the target, with a sandbox that has its dependencies. */
  private async getCode(testFirst: boolean): Promise<void> {
    const { config } = this.deps;
    const url = this.deps.cloneUrl ?? `https://github.com/${config.target.repo}.git`;
    this.code = await CodeBase.clone(this.run, url, this.path("code"));
    this.note("crew", "code", `Copied ${config.target.repo} at ${this.code.commit.slice(0, 10)}`);
    this.codeIsOld = false;
    this.sandbox = null;
    const sandbox = await this.getSandbox(this.code);
    if (!testFirst) return;
    for (const command of [config.target.test, config.target.lint]) {
      const result = await sandbox.test(command, null);
      if (!result.ok) {
        throw new Error(`"${command}" already fails before any change:\n${result.output}`);
      }
    }
    this.note("checks", "baseline", "Tests and lint pass on the untouched code");
  }

  private async getSandbox(code: CodeBase): Promise<Sandbox> {
    const { config, runDir } = this.deps;
    this.sandbox ??=
      this.deps.sandbox ?? (await createSandbox(this.run, code, config.target, runDir));
    return this.sandbox;
  }

  /** The next job from start to end. A cut-off turn goes on from its last finished step. */
  private async oneTurn(): Promise<JobRecord | "none"> {
    let pauses: number[] | null = null;
    let continued = this.state.value.turnActive;
    for (;;) {
      this.trouble = null;
      try {
        if (!this.state.value.turnActive && !(await this.prepareTurn())) return "none";
        const ending = await this.workOnTurn(continued);
        return await this.close(ending.outcome, ending.why, ending.tries);
      } catch (error) {
        const { message } = error as Error;
        this.note("crew", "error", message.slice(0, 600));
        const outage = this.isOutage(message);
        pauses ??= [...(outage ? this.pauses.outage : this.pauses.error)];
        const pause = this.trouble === "budget" ? undefined : pauses.shift();
        if (pause === undefined || Date.now() + pause > this.state.value.stopAt) {
          return await this.close("error", message, null);
        }
        this.note("crew", "waiting", `Trying again in ${Math.round(pause / 1000)}s`);
        await sleep(pause);
        // Built again in case the image is what went missing.
        this.sandbox = null;
        continued = true;
      }
    }
  }

  private isOutage(message: string): boolean {
    return (
      this.trouble === "model" ||
      message.includes(TirionUnavailable.name) ||
      /could not (?:be reached|work)|fetch failed|answered (?:5\d\d|429)|rate limit/i.test(message)
    );
  }

  private turnFile(name: string): string {
    return this.path("turns", String(this.state.value.turn), name);
  }

  /** Reads SonarQube again and shows the Planner the best jobs. False when none is left. */
  private async prepareTurn(): Promise<boolean> {
    const { config, sonar, github } = this.deps;
    const { jobs: records } = this.state.value;
    if (!this.code || this.codeIsOld) await this.getCode(false);
    const root = (this.code as CodeBase).dir;

    const done = new Set(records.flatMap((job) => job.issues));
    const queue = await loadQueue(config, sonar, done);
    const branches = github ? await github.openBranches() : [];
    const jobs = queue.jobs.filter((job) => {
      let why = "";
      if (isProtected(job.path)) why = "The crew may not change this file";
      else if (readTargetFile(root, job.path) === null)
        why = "This file is not in the code any more";
      else if (branches.some((name) => name.startsWith(`debt-crew/${job.id}-`))) {
        why = "A pull request for this is open already";
      }
      if (why) this.setAside(job, why);
      return why === "";
    });
    if (jobs.length === 0) return false;

    const candidates = jobs.slice(0, MAX_CANDIDATES);
    const names = candidates.map((job) => job.rule);
    const rules = await sonar.rules(config.target.sonarProject, names);
    const turn = this.state.value.turn + 1;
    await rm(this.path("turns", String(turn)), { recursive: true, force: true });
    await mkdir(this.path("turns", String(turn)), { recursive: true });
    const saved: Turn = {
      prompt: plannerPrompt(candidates, rules, root),
      jobs: candidates,
      rules: [...rules],
    };
    this.files.json(this.path("turns", String(turn), "turn.json"), saved);
    this.state.update((state) => {
      state.turn = turn;
      state.turnActive = true;
    });
    return true;
  }

  private setAside(job: Job, why: string): void {
    this.note("crew", "needs-you", why, job);
    const now = Date.now();
    this.state.update(({ jobs }) => {
      jobs.push({
        id: job.id,
        path: job.path,
        rule: job.rule,
        severity: job.severity,
        issues: job.issues.map((issue) => issue.key),
        outcome: "needs-you",
        step: "",
        why,
        plan: "",
        review: "",
        tries: 0,
        refusals: [],
        pr: null,
        mergeSha: null,
        omegaUsd: 0,
        startedAt: now,
        endedAt: now,
      });
    });
  }

  private async workOnTurn(continued: boolean): Promise<Ending> {
    const turn = readJson<Turn>(this.turnFile("turn.json"));
    if (!turn) throw new Error("The saved turn is missing");
    this.code ??= await CodeBase.open(this.run, this.path("code"));
    const work = this.jobWork(this.code, await this.getSandbox(this.code), turn, continued);
    const checkpointFile = this.turnFile("checkpoint.json");
    let checkpoint = readJson<AgentWorkflowCheckpoint>(checkpointFile);
    // The end was reached without a plan. There is nothing to keep, so the Planner is asked again.
    const planned = this.state.value.jobs.at(-1)?.outcome === null;
    if (!planned && checkpoint?.nextNodeIds.includes("finish")) checkpoint = null;
    if (continued && checkpoint) {
      this.note("crew", "continue", `Going on with step "${checkpoint.nextNodeIds.join(", ")}"`);
    }
    return runJob({
      models: this.models,
      prompt: turn.prompt,
      jobIds: turn.jobs.map((job) => job.id),
      maxRepairTries: this.deps.config.maxRepairTries,
      steps: work,
      trace: this.trace(),
      checkpoint,
      saveCheckpoint: async (reached) => this.files.json(checkpointFile, reached),
    });
  }

  private jobWork(code: CodeBase, sandbox: Sandbox, turn: Turn, continued: boolean): JobWork {
    const { config, sonar, github, redact, runDir } = this.deps;
    return new JobWork({
      config,
      sonar,
      github,
      models: this.models,
      tirion: this.tirion,
      code,
      sandbox,
      state: this.state,
      files: this.files,
      redact,
      note: this.note,
      trace: this.trace(),
      candidates: turn.jobs,
      rules: new Map(turn.rules),
      runDir,
      runName: this.runName,
      gateTimes: this.gateTimes,
      continued,
    });
  }

  private trace(): TraceSink {
    this.traceFile ??= new FileTraceSink(this.path("traces.json"));
    const sink = this.traceFile;
    return {
      record: (event) => sink.record(redactDeep(event, this.deps.redact) as TraceEvent),
    };
  }

  private async close(outcome: Outcome, why: string, tries: number | null): Promise<JobRecord> {
    const { value } = this.state;
    const open = value.jobs.findLast((job) => job.outcome === null);
    const finished = (job: JobRecord): JobRecord => ({
      ...job,
      outcome,
      why: this.deps.redact(why).slice(0, 1500),
      step: "",
      tries: tries ?? job.tries,
      endedAt: Date.now(),
    });
    // An error before the Planner chose has no job to put it on.
    const nothing = {
      id: "",
      path: "",
      rule: "",
      severity: "",
      issues: [],
      refusals: [],
      pr: null,
    };
    const job = finished(open ?? ({ ...nothing, tries: 0, omegaUsd: 0 } as unknown as JobRecord));
    if (open) {
      this.note("crew", outcome, `${outcome}: ${why.slice(0, 400)}`, job, { tries: job.tries });
      // In the outbox before it is saved as done: a crash in between can repeat a message, not lose it.
      this.tellAbout(job);
    }
    this.state.update((state) => {
      state.turnActive = false;
      const at = state.jobs.findLastIndex((item) => item.outcome === null);
      if (at >= 0) state.jobs[at] = job;
    });
    if (job.mergeSha) this.codeIsOld = true;
    if (open) await rm(this.path("jobs", job.id, "copy"), { recursive: true, force: true });
    return job;
  }

  private tellAbout(job: JobRecord): void {
    const updates = this.deps.config.slack?.updates;
    const problem = job.outcome === "needs-you" || job.outcome === "error";
    if (updates === "every_job" || (updates === "problems_only" && problem)) {
      this.slack.add(jobMessage(job), "thread");
    }
    const { mergingStopped } = this.state.value;
    if (mergingStopped && job.mergeSha)
      this.slack.add(`*No more merges tonight:* ${mergingStopped}`, "both");
  }

  private async end(): Promise<void> {
    const { sonar, config } = this.deps;
    const project = config.target.sonarProject;
    await this.lookAgain();
    try {
      const { gate } = await sonar.mainState(project);
      const after = { open: await sonar.openCount(project), gate };
      this.state.update((state) => {
        state.after = after;
      });
    } catch (error) {
      this.note("sonar", "warning", (error as Error).message);
    }
    const { words, problem } = await writeWords(this.state.value, this.models.fast, this.trace());
    if (problem) this.note("reporter", "warning", `Plain report instead: ${problem}`);
    this.state.update((state) => {
      state.endedAt = Date.now();
    });
    this.files.text(this.path("report.md"), reportMarkdown(this.state.value, words));
    this.note("reporter", "report", words.headline);
    this.slack.add(summaryMessage(this.state.value, words), "channel");
    await this.slack.flush();
    if (this.slack.waiting > 0) {
      this.note("slack", "warning", `${this.slack.waiting} messages could not be sent`);
    }
    this.note("crew", "end", `The night is over: ${this.state.value.stopReason}`);
  }

  /** SonarQube may have scanned main since the last merge was left unconfirmed. */
  private async lookAgain(): Promise<void> {
    const { github } = this.deps;
    const waiting = withOutcome(this.state.value, "merged");
    if (!github || waiting.length === 0 || !this.code) return;
    const work = this.jobWork(
      this.code,
      await this.getSandbox(this.code),
      { prompt: "", jobs: [], rules: [] },
      false,
    );
    for (const job of waiting) {
      try {
        const result = await work.confirm(github, job.mergeSha ?? "", job.issues, 1);
        if (result !== "closed") continue;
        this.state.update(({ jobs }) => {
          const found = jobs.find((item) => item.id === job.id && item.outcome === "merged");
          if (found) found.outcome = "closed";
        });
        this.note("sonar", "closed", `${job.issues.length} issues closed on main`, job);
      } catch (error) {
        this.note("sonar", "warning", (error as Error).message, job);
      }
    }
  }
}
