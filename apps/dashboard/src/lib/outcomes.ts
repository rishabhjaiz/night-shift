import type { Outcome, RunSummary } from "@nocturnal-workers/contract";

export type Tone = "good" | "bad" | "soft";

const STATES: Record<Outcome, [string, Tone]> = {
  closed: ["Closed", "good"],
  merged: ["Merged", "good"],
  ready: ["Ready to merge", "good"],
  fixed: ["Fixed", "good"],
  "needs-you": ["Needs you", "bad"],
  "has-pr": ["Already has a pull request", "soft"],
  "left-alone": ["Left alone as before", "soft"],
  split: ["Split up", "soft"],
  error: ["Error", "bad"],
};

export function stateOf(outcome: Outcome | null, running: boolean): [string, Tone] {
  if (outcome) return STATES[outcome];
  return [running ? "Working" : "Unfinished", "soft"];
}

/** How many jobs are left for a person. */
export const needsYouCount = (outcomes: (Outcome | null)[]): number =>
  outcomes.filter((outcome) => outcome === "needs-you" || outcome === "error").length;

/** All results of a run in one line. `fixed` counts issues, the rest counts jobs. */
export function resultLine(
  { outcomes, fixed }: Pick<RunSummary, "outcomes" | "fixed">,
  running: boolean,
): string {
  const total = (...wanted: (Outcome | null)[]) =>
    outcomes.filter((outcome) => wanted.includes(outcome)).length;
  const needsYou = needsYouCount(outcomes);
  const parts: [number, string][] = [
    [fixed, fixed === 1 ? "issue fixed" : "issues fixed"],
    [total("ready"), "ready to merge"],
    [needsYou, needsYou === 1 ? "needs you" : "need you"],
    [total("has-pr"), "already in a pull request"],
    [total("left-alone"), "left alone as before"],
    [total(null), running ? "in progress" : "unfinished"],
  ];
  const shown = parts.filter(([n]) => n > 0).map(([n, text]) => `${n} ${text}`);
  return shown.join(", ") || "No issues picked yet";
}
