import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  JobResult,
  ReasoningAnswer,
  Run,
  RunDetails,
  RunJob,
  RunSummary,
} from "@nocturnal-workers/contract";
import type { Config } from "../config/config.ts";
import { configText } from "../config/print.ts";
import { type JobRecord, type NightState, outcomeOf } from "../domain/night.ts";
import { createRedactor } from "../platform/redact.ts";
import { readJson } from "../storage/files.ts";
import { type CrewEvent, readEvents } from "../storage/run-log.ts";
import { jobsFromEvents, workSegments } from "./timeline.ts";

const MAX_EVENTS = 300;
const MAX_RUNS = 40;

function isRunning(dir: string): boolean {
  try {
    return process.kill(Number(readFileSync(join(dir, "crew.pid"), "utf8")), 0);
  } catch {
    return false;
  }
}

/** Runs from before a job could have several files have only a `path`. */
type SavedJob = Omit<JobRecord, "paths"> & { paths?: string[]; path?: string };

const publicJob = (saved: SavedJob): RunJob => {
  const { id, rule, severity, issues, why, tries, pr } = saved;
  const paths = saved.paths ?? [saved.path ?? ""];
  return { id, paths, rule, severity, issues, outcome: outcomeOf(saved), why, tries, pr };
};

const FIXED = new Set<RunJob["outcome"]>(["closed", "merged", "fixed"]);

/** A run without a saved result doesn't know the issues of a job, but there was at least one. */
const fixedIssues = (jobs: RunJob[]): number =>
  jobs
    .filter(({ outcome }) => FIXED.has(outcome))
    .reduce((sum, { issues }) => sum + Math.max(1, issues.length), 0);

/** The first step the log names after each restart, unless the crew was stopped again before it. */
function restartsOf(state: NightState | null, events: CrewEvent[]): RunDetails["restarts"] {
  const saved = state?.restarts ?? [];
  return saved.map(({ lastSeen, at }, place) => {
    const from = Date.parse(at);
    const until = Date.parse(saved[place + 1]?.at ?? "") || Number.POSITIVE_INFINITY;
    const found = events.find(({ type, time }) => {
      const moment = Date.parse(time);
      return type === "continue" && moment >= from && moment < until;
    });
    return { lastSeen, at, next: /"(.+)"/.exec(found?.message ?? "")?.[1] ?? null };
  });
}

/** Null when the folder has no run in it yet. */
function readRun(root: string, name: string): Run | null {
  const dir = join(root, name);
  const settings = readJson<Config>(join(dir, "settings.json"));
  const events = readEvents(join(dir, "events.jsonl"));
  const first = events[0];
  const last = events.at(-1);
  if (!settings || !first || !last) return null;
  const state = readJson<NightState>(join(dir, "state.json"));
  const segments = workSegments(events);
  const startedAt = Math.min(state?.startedAt ?? Number.POSITIVE_INFINITY, Date.parse(first.time));
  const running = !state?.endedAt && isRunning(dir);
  const endedAt = running ? null : (state?.endedAt ?? Date.parse(last.time));
  const jobs = state?.jobs.map(publicJob) ?? jobsFromEvents(events);
  const outcomes = jobs.map((job) => job.outcome);
  const words = state?.words;
  return {
    summary: {
      name,
      repo: settings.target.repo,
      startedAt,
      endedAt,
      finished: Boolean(state?.endedAt),
      outcomes,
      fixed: fixedIssues(jobs),
    },
    details: {
      project: settings.target.sonarProject,
      jobs,
      segments,
      settings: configText(settings),
      limits: { ...settings.budget, stopAfterMs: settings.stopAfterMs },
      stopReason: state?.stopReason ?? null,
      open: state ? { before: state.before.open, after: state.after?.open ?? null } : null,
      usd: state?.spend.usd ?? null,
      tirionRuns:
        state?.tirionRuns ??
        events.filter((e) => e.agent === "tirion" && e.type === "start").length,
      restarts: restartsOf(state, events),
      events: events
        .slice(-MAX_EVENTS)
        .map(({ time, agent, subject = "", message }) => ({ time, agent, subject, message })),
      brief: words
        ? { headline: words.headline, bestCatch: words.best_catch, wentWrong: words.went_wrong }
        : null,
    },
  };
}

/** All saved runs, newest first. An ended run doesn't change, so it is read once. */
export class SavedRuns {
  private readonly root: string;
  private readonly ended = new Map<string, Run>();

  private readonly shown: (name: string) => boolean;

  constructor(root: string, shown: (name: string) => boolean = () => true) {
    this.root = root;
    this.shown = shown;
  }

  names(): string[] {
    if (!existsSync(this.root)) return [];
    return readdirSync(this.root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter(this.shown)
      .sort()
      .reverse()
      .slice(0, MAX_RUNS);
  }

  /** The path is made with the name from the folder, never with the one that was asked for. */
  get(asked: string): Run | null {
    const name = this.names().find((item) => item === asked);
    if (!name) return null;
    const known = this.ended.get(name);
    if (known) return known;
    const run = readRun(this.root, name);
    // A stopped run can still be continued with --resume, so only a real end is remembered.
    if (run?.details.stopReason && run.summary.endedAt) this.ended.set(name, run);
    return run;
  }

  list(): RunSummary[] {
    return this.names().flatMap((name) => this.get(name)?.summary ?? []);
  }

  /** How the latest work on each issue ended, by SonarQube's key. */
  results(): Map<string, JobResult> {
    const results = new Map<string, JobResult>();
    for (const name of this.names()) {
      const run = this.get(name);
      // Within a night the last one counts: a job that was split comes again.
      for (const { issues, outcome, pr } of run?.details.jobs.toReversed() ?? []) {
        // The night that opened the pull request, or decided to leave it alone, says more.
        if (outcome === "has-pr" || outcome === "left-alone") continue;
        const result = { run: name, running: run?.summary.endedAt === null, outcome, pr };
        for (const key of issues) if (!results.has(key)) results.set(key, result);
      }
    }
    return results;
  }

  /** How Tirion worked on one try. Only names from the saved run are used in a path. */
  reasoning(run: Run, jobId: string | null, number: string | null): ReasoningAnswer | null {
    const job = run.details.jobs.find((item) => item.id === jobId);
    const tries = Array.from({ length: job?.tries ?? 0 }, (_, i) => `try-${i + 1}`);
    const folder = tries.find((item) => item === `try-${number}`);
    if (!job || !folder) return null;
    const dir = join(this.root, run.summary.name, "jobs", job.id, folder);
    const diffFile = join(dir, "change.diff");
    return {
      decision: readJson(join(dir, "decision.json")),
      steps: readJson(join(dir, "reasoning.json")),
      diff: existsSync(diffFile) ? createRedactor()(readFileSync(diffFile, "utf8")) : "",
    };
  }
}
