import type { Outcome, RunSummary } from "@nocturnal-workers/contract";

export type Tone = "good" | "bad" | "soft";

const STATES: Record<Outcome, [string, Tone]> = {
  closed: ["Closed", "good"],
  merged: ["Merged", "good"],
  ready: ["Ready to merge", "good"],
  fixed: ["Fixed", "good"],
  "needs-you": ["Needs you", "bad"],
  split: ["Split up", "soft"],
  error: ["Error", "bad"],
};

export function stateOf(outcome: Outcome | null, running: boolean): [string, Tone] {
  if (outcome) return STATES[outcome];
  return [running ? "Working" : "Unfinished", "soft"];
}

/** All results of a run in one line. `fixed` counts issues, the rest counts jobs. */
export function resultLine(
  { outcomes, fixed }: Pick<RunSummary, "outcomes" | "fixed">,
  running: boolean,
): string {
  const total = (...wanted: (Outcome | null)[]) =>
    outcomes.filter((outcome) => wanted.includes(outcome)).length;
  const needsYou = total("needs-you", "error");
  const parts: [number, string][] = [
    [fixed, fixed === 1 ? "issue fixed" : "issues fixed"],
    [total("ready"), "ready to merge"],
    [needsYou, needsYou === 1 ? "needs you" : "need you"],
    [total(null), running ? "in progress" : "unfinished"],
  ];
  const shown = parts.filter(([n]) => n > 0).map(([n, text]) => `${n} ${text}`);
  return shown.join(", ") || "No issues picked yet";
}
