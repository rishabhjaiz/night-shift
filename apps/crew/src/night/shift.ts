import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  type AgentWorkflowCheckpoint,
  FileTraceSink,
  type TraceEvent,
  type TraceSink,
} from "@future-agi/omega-core";
import { budgetModels, type Models, realModels, type Trouble } from "../agents/models.ts";
import { writeWords } from "../agents/reporter.ts";
import type { Config } from "../config/config.ts";
import { ruleName } from "../domain/issue.ts";
import type { Job } from "../domain/job.ts";
import {
  type JobRecord,
  type NightState,
  newNight,
  newRecord,
  type Outcome,
  type Words,
  withOutcome,
} from "../domain/night.ts";
import type { Sandbox } from "../integrations/docker.ts";
import type { GitHub } from "../integrations/github.ts";
import { type SlackClient, SlackThread } from "../integrations/slack.ts";
import type { SonarClient } from "../integrations/sonar.ts";
import { createTirion, type Tirion } from "../integrations/tirion.ts";
import { type Exec, exec, stopLeftover } from "../platform/exec.ts";
import { type Redact, redactDeep } from "../platform/redact.ts";
import { reportMarkdown } from "../reporting/report.ts";
import {
  jobMessage,
  restartMessage,
  startMessage,
  summaryMessage,
} from "../reporting/slack-messages.ts";
import { readJson, SafeFiles } from "../storage/files.ts";
import { RunLog, readEvents } from "../storage/run-log.ts";
import { StateFile } from "../storage/state-file.ts";
import { GATE_TIMES, type GateTimes } from "./gate.ts";
import type { Note } from "./job-context.ts";
import { JobWork } from "./job-work.ts";
import { Merger } from "./merger.ts";
import { isOutage, PAUSES, type Pauses } from "./outages.ts";
import { loadQueue } from "./queue.ts";
import { Target } from "./target.ts";
import { type Turn, Turns } from "./turns.ts";
import { type Ending, runJob } from "./workflow.ts";

const MAX_ERRORS_IN_A_ROW = 3;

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

/** One night. */
export class Shift {
  private readonly deps: ShiftDeps;
  private readonly run: Exec;
  private readonly target: Target;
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
    const { config, runDir, cloneUrl, sandbox } = deps;
    this.target = new Target({
      config,
      runDir,
      run: this.run,
      note: (...args) => this.note(...args),
      ...(cloneUrl ? { cloneUrl } : {}),
      ...(sandbox ? { sandbox } : {}),
    });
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
    await this.target.refresh();
    await this.target.mustPassUntouched();

    const startedAt = Date.now();
    this.files.json(this.path("settings.json"), config);
    const night = newNight({
      repo: config.target.repo,
      project,
      local: github === null,
      startedAt,
      stopAt: startedAt + config.stopAfterMs,
      before,
    });
    this.state = new StateFile(stateFile, night);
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

  /** The next job from start to end. A cut-off turn goes on from its last finished step. */
  private async oneTurn(): Promise<JobRecord | "none"> {
    let pauses: number[] | null = null;
    let continued = this.state.value.turnActive;
    for (;;) {
      this.trouble = null;
      try {
        if (!this.state.value.turnActive && !(await this.turns().next())) return "none";
        const ending = await this.workOnTurn(continued);
        return await this.close(ending.outcome, ending.why, ending.tries);
      } catch (error) {
        const { message } = error as Error;
        this.note("crew", "error", message.slice(0, 600));
        const outage = this.trouble === "model" || isOutage(message);
        pauses ??= [...(outage ? this.pauses.outage : this.pauses.error)];
        const pause = this.trouble === "budget" ? undefined : pauses.shift();
        if (pause === undefined || Date.now() + pause > this.state.value.stopAt) {
          return await this.close("error", message, null);
        }
        this.note("crew", "waiting", `Trying again in ${Math.round(pause / 1000)}s`);
        await sleep(pause);
        this.target.forgetSandbox();
        continued = true;
      }
    }
  }

  private turnFile(name: string): string {
    return this.path("turns", String(this.state.value.turn), name);
  }

  private turns(): Turns {
    const { config, sonar, github, runDir } = this.deps;
    const { target, state, files, note } = this;
    return new Turns({ config, sonar, github, runDir, target, state, files, note });
  }

  private async workOnTurn(continued: boolean): Promise<Ending> {
    const turn = readJson<Turn>(this.turnFile("turn.json"));
    if (!turn) throw new Error("The saved turn is missing");
    const work = await this.jobWork(turn, continued);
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

  private async jobWork(turn: Turn, continued: boolean): Promise<JobWork> {
    const { config, sonar, github, redact, runDir } = this.deps;
    return new JobWork({
      config,
      sonar,
      github,
      models: this.models,
      tirion: this.tirion,
      code: await this.target.code(),
      sandbox: await this.target.sandbox(),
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
    const nobody: Job = { id: "", path: "", rule: "", severity: "INFO", issues: [] };
    const job = finished(open ?? newRecord(nobody, {}));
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
    if (job.mergeSha) this.target.mainMoved();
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
      state.words = redactDeep(words, this.deps.redact) as Words;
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
    const { github, config, sonar } = this.deps;
    const waiting = withOutcome(this.state.value, "merged");
    if (!github || waiting.length === 0) return;
    const { state, note, gateTimes } = this;
    const merger = new Merger({ config, sonar, github, state, note, gateTimes });
    for (const job of waiting) {
      try {
        const result = await merger.confirm(job.mergeSha ?? "", job.issues, 1);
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
