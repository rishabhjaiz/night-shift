/**
 * What the crew's dashboard server sends and the dashboard app reads. Types only, so nothing of the
 * crew ends up in the browser. The server's answers are checked against these when it compiles.
 */

/** `split`: a job with several files failed, and each file got a job of its own.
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

/** Who can be at work. Each has its own row in the timeline. */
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
  /** All with the same rule. Never empty. */
  paths: string[];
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
  /** How many issues were fixed. A job can have several. */
  fixed: number;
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
  /** Each time the crew was killed or lost power and came back. `next` is the step it went on with. */
  restarts: { lastSeen: string; at: string; next: string | null }[];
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

/** How the crew's latest work on an issue ended. */
export interface JobResult {
  run: string;
  running: boolean;
  outcome: Outcome | null;
  pr: { number: number; url: string } | null;
}

/** The open issues of one rule in one file. */
export interface OpenFile {
  path: string;
  issues: { key: string; line: number | null; message: string }[];
  /** Null when the crew never worked on them. */
  last: JobResult | null;
}

/** One kind of mistake. The crew works on one rule at a time. */
export interface OpenRule {
  /** Such as `typescript:S7773`. */
  key: string;
  /** SonarQube's own title. Empty when it could not be read. */
  name: string;
  severity: string;
  /** The crew never merges fixes for this rule by itself. */
  risky: boolean;
  /** How many jobs the crew makes of it. */
  batches: number;
  files: OpenFile[];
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
  /** In the order the crew works on them. */
  rules: OpenRule[];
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
