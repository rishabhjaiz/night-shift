import type {
  Lane,
  Outcome,
  Run,
  RunDetails,
  RunJob,
  RunSummary,
  Segment,
} from "@nocturnal-workers/contract";
import { capitalize, clock, count, day } from "./format.ts";
import { splitPath } from "./issues.ts";

/** One issue from the moment it was picked to its end. */
export interface Chapter {
  at: number;
  job: RunJob;
  steps: Segment[];
}

/** The crew was killed or lost power. */
export interface PowerCut {
  /** Its last line in the log. The cut itself was a little later, but nobody could write that down. */
  from: number;
  /** Null when nobody has started it again. */
  until: number | null;
  next: string | null;
}

/** What an agent's message says, without the label the log puts before it. */
const said = (message: string): string =>
  message.replace(/^(?:picked|approved|refused|try \d{1,3} failed): /, "");

/** A failed try is written down twice: by Tirion, and by the crew that sends it back. */
function withoutEchoes(steps: Segment[]): Segment[] {
  return steps.filter((step, place) => {
    const before = steps[place - 1];
    const echo = step.refused && before?.refused && before.lane === step.lane;
    return !(echo && said(before.message) === said(step.message));
  });
}

/** The night in the order it happened. Issues without a saved step come last. */
export function tellNight({ jobs, segments }: RunDetails): Chapter[] {
  const chapters = jobs.map((job): Chapter => {
    const steps = withoutEchoes(segments.filter((segment) => segment.job === job.id));
    return { at: steps[0]?.from ?? Number.POSITIVE_INFINITY, job, steps };
  });
  // Two issues without a step are equal, and Infinity minus Infinity is not a number.
  return chapters.sort((a, b) => (a.at === b.at ? 0 : a.at - b.at));
}

/** The steps of a job, as the crew's log names them. */
const STEPS: Record<string, string> = {
  planner: "Choosing the next issue",
  "check-plan": "Checking the plan",
  fix: "Tirion's fix",
  check: "The tests",
  reviewer: "The Reviewer",
  "read-review": "Reading the review",
  skeptic: "The Skeptic",
  publish: "The pull request",
  gate: "Waiting for GitHub and SonarQube",
  judge: "Deciding what comes next",
  finish: "Finishing the issue",
};

/** Every time the crew was cut off, and the one it has not come back from. */
export function powerCuts({ summary, details }: Run): PowerCut[] {
  const cuts = details.restarts.map(
    ({ lastSeen, at, next }): PowerCut => ({
      from: Date.parse(lastSeen),
      until: Date.parse(at),
      next: next && (STEPS[next] ?? next),
    }),
  );
  // Without this number the run saved nothing, so there is nothing to go on with.
  const dead = summary.endedAt !== null && !summary.finished && details.open !== null;
  return dead ? [...cuts, { from: summary.endedAt ?? 0, until: null, next: null }] : cuts;
}

/** `transfer-balance-dialog.component.ts` is the "Transfer balance dialog". */
export function titleOf([path = "", ...more]: string[]): string {
  const { file } = splitPath(path);
  const [name = ""] = file.split(".");
  const words = name
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .trim()
    .toLowerCase();
  const title = capitalize(words) || file;
  return more.length > 0 ? `${title} and ${count(more.length, "more file", "more files")}` : title;
}

export interface Telling {
  who: string;
  did: string;
  /** The agent's own words. */
  words?: string;
}

const REFUSED: Record<Lane, [string, string]> = {
  planner: ["The Planner", "left it alone"],
  tirion: ["Tirion", "had to stop"],
  checks: ["The checks", "failed"],
  reviewer: ["The Reviewer", "sent it back"],
  skeptic: ["The Skeptic", "found a case that breaks it"],
  gate: ["GitHub or SonarQube", "said no"],
};

const DONE: Record<Exclude<Lane, "gate">, [string, string]> = {
  planner: ["The Planner", "chose this issue"],
  tirion: ["Tirion", "made the change"],
  checks: ["Tests, lint and limits", "passed"],
  reviewer: ["The Reviewer", "agreed"],
  skeptic: ["The Skeptic", "tried to break it and found nothing"],
};

/** One step as a sentence. */
export function tellStep({ lane, message, refused }: Segment): Telling {
  const words = capitalize(said(message));
  if (refused) {
    const [who, did] = REFUSED[lane];
    return { who, did, words };
  }
  if (lane === "gate") {
    // The two things that can go well here have fixed wordings. Anything else speaks for itself.
    if (message.endsWith("closed on main")) {
      return { who: "SonarQube", did: "confirmed that the problem is gone" };
    }
    if (message === "CI passed, quality gate passed") {
      return { who: "GitHub's tests and SonarQube", did: "said yes" };
    }
    return { who: "GitHub and SonarQube", did: "answered", words };
  }
  if (lane === "planner" && !message.startsWith("picked"))
    return { who: "The Planner", did: "left it alone" };
  const [who, did] = DONE[lane];
  return lane === "reviewer" ? { who, did, words } : { who, did };
}

/** How an issue ended, in one sentence. Null while the crew works on it. */
export function endingOf({ outcome, tries, pr }: RunJob): string | null {
  const fixed = tries > 1 ? `Fixed on try ${tries}` : "Fixed on the first try";
  const merged = pr ? `merged as pull request ${pr.number}` : "merged";
  const endings: Record<Outcome, string> = {
    closed: `${fixed}, ${merged}, and SonarQube confirmed it.`,
    merged: `${fixed} and ${merged}. SonarQube has not confirmed it yet.`,
    ready: `${fixed}. ${pr ? `Pull request ${pr.number}` : "It"} waits for you to merge it.`,
    fixed: `${fixed}. No pull request was opened.`,
    "needs-you": tries > 0 ? `Not solved after ${count(tries, "try", "tries")}.` : "Not tried.",
    "has-pr": "A pull request of an earlier night is still open.",
    "left-alone": "An earlier night left this alone, and the code is still the same.",
    split: "This did not work for all files together, so each one is tried alone.",
    error: "Something broke while the crew worked on it.",
  };
  return outcome && endings[outcome];
}

/** The result of the night as one sentence. */
export function headline(
  { outcomes, fixed }: Pick<RunSummary, "outcomes" | "fixed">,
  running: boolean,
): string {
  const total = (...wanted: Outcome[]) =>
    outcomes.filter((outcome) => outcome && wanted.includes(outcome)).length;
  const ready = total("ready");
  const left = total("needs-you", "error");
  const parts = [
    fixed > 0 && `fixed ${count(fixed, "issue")}`,
    ready > 0 && `has ${count(ready, "fix", "fixes")} ready to merge`,
    left > 0 && `left ${left} for you`,
  ].filter((part) => part !== false);
  if (parts.length === 0) return running ? "The crew is at work" : "Nothing was fixed";
  const last = parts.pop();
  return `The crew ${parts.length > 0 ? `${parts.join(", ")} and ${last}` : last}`;
}

/** What someone should know before reading on. */
export function opening({ summary, details }: Run): string {
  const { repo, startedAt, endedAt } = summary;
  const { stopReason, open, tirionRuns, segments, jobs } = details;
  const start = `${day(startedAt)}, ${clock(startedAt)}`;
  const sentences = [
    endedAt === null
      ? `It has been working on ${repo} since ${start}.`
      : `It worked on ${repo} on ${start} to ${clock(endedAt)}.`,
  ];
  if (open && open.after !== null && open.after !== open.before) {
    sentences.push(`SonarQube went from ${open.before} open issues to ${open.after}.`);
  }
  const sentBack = withoutEchoes(segments).filter(({ refused }) => refused).length;
  if (tirionRuns > 0) {
    const back = sentBack > 0 ? `, and ${sentBack} did not get through` : "";
    sentences.push(`Tirion made ${count(tirionRuns, "try", "tries")}${back}.`);
  }
  const skipped = jobs.filter(({ outcome }) => outcome === "has-pr").length;
  if (skipped > 0) {
    sentences.push(
      `It left out ${count(skipped, "batch", "batches")}, because earlier pull requests for them are still open.`,
    );
  }
  const leftAlone = jobs.filter(({ outcome }) => outcome === "left-alone").length;
  if (leftAlone > 0) {
    sentences.push(
      `It remembered ${count(leftAlone, "decision")} of earlier nights and did not look at that code again.`,
    );
  }
  if (stopReason) sentences.push(`The crew stopped because ${stopReason}.`);
  else if (endedAt !== null) sentences.push("The run was cut off before its end.");
  return sentences.join(" ");
}

/** The whole run, waiting included, spread over the issues it fixed. Null when there are none. */
export const timePerIssue = (fixed: number, ms: number): number | null =>
  fixed > 0 ? ms / fixed : null;

export interface Share {
  name: string;
  ms: number;
}

const WORK: [string, Lane[]][] = [
  ["Preparing and reviewing", ["planner", "reviewer", "skeptic"]],
  ["Fixing", ["tirion"]],
  ["Testing on this computer", ["checks"]],
  ["Waiting for GitHub and SonarQube", ["gate"]],
];

/** Where the time went. Only what took any. */
export function timeShares(segments: Segment[]): Share[] {
  return WORK.map(([name, lanes]) => ({
    name,
    ms: segments
      .filter(({ lane }) => lanes.includes(lane))
      .reduce((sum, { from, to }) => sum + to - from, 0),
  })).filter(({ ms }) => ms > 0);
}
