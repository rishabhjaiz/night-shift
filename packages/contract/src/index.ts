/**
 * What the crew's dashboard server sends and the dashboard app reads. Types only, so nothing of the
 * crew ends up in the browser. The server's answers are checked against these when it compiles.
 */

export type Outcome = "closed" | "merged" | "ready" | "fixed" | "needs-you" | "error";

/** Who can be at work. One lane is one color. */
export type Lane = "planner" | "tirion" | "checks" | "reviewer" | "skeptic" | "gate";

/** One stretch of work by one agent on one job. Times are in milliseconds. */
export interface Segment {
  lane: Lane;
  job: string;
  from: number;
  to: number;
  refused: boolean;
  subject: string;
  message: string;
}

export interface RunJob {
  id: string;
  path: string;
  rule: string;
  severity: string;
  /** SonarQube's keys. */
  issues: string[];
  /** Null while the crew works on it, or when the run stopped before its end. */
  outcome: Outcome | null;
  why: string;
  tries: number;
  pr: { number: number; url: string } | null;
}

/** One line in the list of runs. */
export interface RunSummary {
  name: string;
  repo: string;
  startedAt: number;
  /** Null while it runs. */
  endedAt: number | null;
  /** It came to its end and has a morning brief. A run that was cut off has none. */
  finished: boolean;
  outcomes: (Outcome | null)[];
  /** The run as equal parts of time, each with the lane that worked most in it. */
  strip: (Lane | null)[];
}

export interface RunEvent {
  time: string;
  agent: string;
  subject?: string;
  message: string;
}

export interface RunDetails {
  /** SonarQube's project key. */
  project: string;
  jobs: RunJob[];
  segments: Segment[];
  /** The settings of this run, as a `tonight.yml`. */
  settings: string;
  limits: { omegaUsd: number; tirionRuns: number; stopAfterMs: number };
  stopReason: string | null;
  /** Open issues in SonarQube. Null when the run saved no result. */
  open: { before: number; after: number | null } | null;
  usd: number | null;
  tirionRuns: number;
  restarts: { lastSeen: string; at: string }[];
  events: RunEvent[];
  /** The Reporter's words. Null while it runs, and for runs from before they were saved. */
  brief: { headline: string; bestCatch: string; wentWrong: string } | null;
}

export interface Run {
  summary: RunSummary;
  details: RunDetails;
}

/** `GET /api/runs?run=<name>`. Without a name, the run the dashboard was started for. */
export interface RunsAnswer {
  runs: RunSummary[];
  /** Null when there is no run yet. */
  run: Run | null;
}

/** How the crew's latest work on a job ended. */
export interface JobResult {
  run: string;
  running: boolean;
  outcome: Outcome | null;
  pr: { number: number; url: string } | null;
}

/** Issues with the same rule in the same file. The crew fixes them together. */
export interface OpenJob {
  id: string;
  path: string;
  rule: string;
  severity: string;
  issues: { key: string; line: number | null; message: string }[];
  /** Null when the crew never worked on it. */
  last: JobResult | null;
}

export interface OpenIssues {
  /** SonarQube's project key. */
  project: string;
  /** Issues that match the filters in `tonight.yml`. */
  total: number;
  /** How many of them `skip_paths` leaves out. */
  skipped: number;
  /** When SonarQube was asked. */
  readAt: number;
  jobs: OpenJob[];
}

/** `GET /api/issues`. With a problem, the list is the last known one. */
export interface IssuesAnswer {
  list: OpenIssues | null;
  problem: string | null;
}

export interface ReasoningStep {
  time: string;
  kind: "thinking" | "action" | "result";
  tool?: string;
  text: string;
}

/** `GET /api/reasoning?run=<name>&job=<id>&try=<number>` */
export interface ReasoningAnswer {
  /** Tirion's own note. Empty when it left none. */
  decision: { changed?: string; why?: string; considered?: string; unsure?: string } | null;
  steps: ReasoningStep[] | null;
  diff: string;
}
