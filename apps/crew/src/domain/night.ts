import type { Job } from "./job.ts";

/** `split`: a job with several files failed, and each file gets a job of its own.
 * `has-pr`: left out, because a pull request of an earlier night is still open.
 * `left-alone`: left out, because the Planner left it alone in an earlier night and nothing changed. */
export type Outcome =
  | "closed"
  | "merged"
  | "ready"
  | "fixed"
  | "needs-you"
  | "has-pr"
  | "left-alone"
  | "split"
  | "error";

export interface Refusal {
  by: string;
  reason: string;
}

export interface JobRecord {
  id: string;
  paths: string[];
  rule: string;
  severity: string;
  issues: string[];
  /** Null while the crew works on it. */
  outcome: Outcome | null;
  step: string;
  why: string;
  plan: string;
  /** What the Reviewer said when it approved. */
  review: string;
  tries: number;
  refusals: Refusal[];
  pr: { number: number; url: string } | null;
  mergeSha: string | null;
  omegaUsd: number;
  startedAt: number;
  endedAt: number | null;
}

/** What the Omega agents used so far. */
export interface Spend {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  usd: number;
}

export interface NightState {
  repo: string;
  project: string;
  /** Works on this computer only: no pull request, no merge. */
  local: boolean;
  startedAt: number;
  stopAt: number;
  endedAt: number | null;
  stopReason: string | null;
  turn: number;
  /** True while a turn has started but not ended. A restart continues it. */
  turnActive: boolean;
  jobs: JobRecord[];
  /** The Tirion session that is running now, to stop it if it outlives a crash. */
  activeSession: string | null;
  tirionRuns: number;
  tirionUsd: number;
  /** Runs whose cost Tirion didn't say. */
  tirionUnknown: number;
  spend: Spend;
  usdByAgent: Record<string, number>;
  mergingStopped: string | null;
  before: { open: number; gate: string | null };
  after: { open: number; gate: string | null } | null;
  restarts: { lastSeen: string; at: string; step: string }[];
  /** For the morning. Null until the night is over. */
  words: Words | null;
}

/** The newest night, seen from another program. */
export interface NightNow {
  runDir: string;
  /** Null while the crew checks that the untouched code passes. */
  state: NightState | null;
  running: boolean;
  startedAt: number;
  /** Someone asked it to stop. */
  stopping: boolean;
  /** The newest line of its log, while it runs. */
  last: { type: string; message: string; at: number } | null;
  /** When a newer night was started that ended before its first job. */
  failedStart: number | null;
}

export const HAS_PR = "A pull request for this is open already";

/** Nights from before `has-pr` existed saved such a job as `needs-you`. */
export const outcomeOf = ({
  outcome,
  why,
}: Pick<JobRecord, "outcome" | "why">): JobRecord["outcome"] =>
  outcome === "needs-you" && why === HAS_PR ? "has-pr" : outcome;

export const withOutcome = (state: NightState, ...outcomes: Outcome[]): JobRecord[] =>
  state.jobs.filter((job) => {
    const outcome = outcomeOf(job);
    return outcome !== null && outcomes.includes(outcome);
  });

/** Issues that this night left alone without a try. A later night does the same while the code is
 * the same. */
export const leftAlone = (state: NightState): Set<string> =>
  new Set(
    withOutcome(state, "left-alone", "needs-you")
      .filter((job) => job.tries === 0 && job.paths.length === 1)
      .flatMap((job) => job.issues),
  );

/** The words of the Reporter. */
export interface Words {
  headline: string;
  best_catch: string;
  went_wrong: string;
}

type NightStart = Pick<
  NightState,
  "repo" | "project" | "local" | "startedAt" | "stopAt" | "before"
>;

export const newNight = (start: NightStart): NightState => ({
  ...start,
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
  after: null,
  restarts: [],
  words: null,
});

export const newRecord = (job: Job, known: Partial<JobRecord>): JobRecord => ({
  id: job.id,
  paths: job.paths,
  rule: job.rule,
  severity: job.severity,
  issues: job.issues.map((issue) => issue.key),
  outcome: null,
  step: "",
  why: "",
  plan: "",
  review: "",
  tries: 0,
  refusals: [],
  pr: null,
  mergeSha: null,
  omegaUsd: 0,
  startedAt: Date.now(),
  endedAt: null,
  ...known,
});
