import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Config, configText } from "./config.ts";
import { type CrewEvent, readEvents } from "./events.ts";
import { readJson } from "./files.ts";
import type { JobRecord, NightState } from "./state.ts";

const MAX_EVENTS = 300;
const MAX_RUNS = 40;
const STRIP_PARTS = 60;

export interface Segment {
  lane: string;
  job: string;
  from: number;
  to: number;
  refused: boolean;
  subject: string;
  message: string;
}

const LANES: Record<string, string> = {
  planner: "planner",
  tirion: "tirion",
  checks: "checks",
  reviewer: "reviewer",
  skeptic: "skeptic",
  sonar: "gate",
  ci: "gate",
};
/** These say that something begins or waits, so nobody worked in the time before them. */
const NOT_WORK = new Set(["start", "waiting", "warning"]);

/** Who worked when. An event marks the end of a piece of work, which began at the event before it. */
export function workSegments(events: CrewEvent[]): Segment[] {
  const segments: Segment[] = [];
  let from: number | null = null;
  for (const { time, agent, type, job, subject = "", message } of events) {
    const to = Date.parse(time);
    const lane = LANES[agent];
    if (lane && job && from !== null && !NOT_WORK.has(type)) {
      const refused = type === "refused" || type === "failed";
      segments.push({ lane, job, from, to, refused, subject, message });
    }
    from = to;
  }
  return segments;
}

type Job = Pick<
  JobRecord,
  "id" | "path" | "rule" | "severity" | "issues" | "outcome" | "why" | "tries" | "pr"
>;

/** For a run that ended before it saved a result: what its log says about each issue. */
export function jobsFromEvents(events: CrewEvent[]): Job[] {
  const jobs = new Map<string, Job>();
  for (const { agent, type, job: id, subject = "", message } of events) {
    if (!id) continue;
    const cut = subject.lastIndexOf(" ");
    const job = jobs.get(id) ?? {
      id,
      path: subject.slice(0, cut),
      rule: subject.slice(cut + 1),
      severity: "",
      issues: [],
      outcome: null,
      why: "",
      tries: 0,
      pr: null,
    };
    if (agent === "tirion" && type === "start") job.tries++;
    if (type === "plan") job.why = message.replace(/^picked: /, "");
    if (type === "needs-you" || type === "fixed") {
      job.outcome = type;
      job.why ||= message;
    }
    jobs.set(id, job);
  }
  return [...jobs.values()];
}

function isRunning(dir: string): boolean {
  try {
    return process.kill(Number(readFileSync(join(dir, "crew.pid"), "utf8")), 0);
  } catch {
    return false;
  }
}

/** The run as a few colors, for the list of runs. */
function strip(segments: Segment[], from: number, to: number): (string | null)[] {
  const size = Math.max(1, to - from) / STRIP_PARTS;
  return Array.from({ length: STRIP_PARTS }, (_, i) => {
    const start = from + i * size;
    let best: string | null = null;
    let most = 0;
    for (const segment of segments) {
      const time = Math.min(segment.to, start + size) - Math.max(segment.from, start);
      if (time > most) [best, most] = [segment.lane, time];
    }
    return best;
  });
}

export function readRun(root: string, name: string) {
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
  const jobs: Job[] = state?.jobs ?? jobsFromEvents(events);
  const outcomes = jobs.map((job) => job.outcome);
  return {
    summary: {
      name,
      repo: settings.target.repo,
      startedAt,
      endedAt,
      outcomes,
      strip: strip(segments, startedAt, endedAt ?? Date.now()),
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
      restarts: state?.restarts ?? [],
      events: events
        .slice(-MAX_EVENTS)
        .map(({ time, agent, subject, message }) => ({ time, agent, subject, message })),
    },
  };
}

export type Run = NonNullable<ReturnType<typeof readRun>>;

/** All saved runs, newest first. An ended run doesn't change, so it is read once. */
export class Runs {
  readonly root: string;
  private readonly ended = new Map<string, Run>();

  constructor(root: string) {
    this.root = root;
  }

  names(): string[] {
    if (!existsSync(this.root)) return [];
    return readdirSync(this.root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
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

  list(): Run["summary"][] {
    return this.names().flatMap((name) => this.get(name)?.summary ?? []);
  }
}
