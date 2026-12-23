import { type JobRecord, type NightState, type Outcome, withOutcome } from "../domain/night.ts";
import { oneLine } from "../platform/redact.ts";

export const usd = (amount: number): string => `$${amount.toFixed(2)}`;

export const count = (amount: number, one: string, many = `${one}s`): string =>
  `${amount} ${amount === 1 ? one : many}`;

export const issuesIn = (jobs: JobRecord[]): number =>
  jobs.reduce((sum, job) => sum + job.issues.length, 0);

/** "6 issues in 2 batches", since a batch can fix several issues. */
export const amountOf = (jobs: JobRecord[]): string =>
  jobs.length === 0
    ? "0"
    : `${count(issuesIn(jobs), "issue")} in ${count(jobs.length, "batch", "batches")}`;

export function clock(ms: number): string {
  const time = new Date(ms);
  const two = (value: number): string => String(value).padStart(2, "0");
  return `${two(time.getHours())}:${two(time.getMinutes())}`;
}

export const OUTCOMES: Record<Outcome, string> = {
  closed: "Closed",
  merged: "Merged, waiting for SonarQube",
  ready: "Ready for you",
  fixed: "Fixed on this computer",
  "needs-you": "Needs you",
  "has-pr": "Already has a pull request",
  "left-alone": "Left alone, as in an earlier night",
  split: "Split up, each file is tried alone",
  error: "Error",
};

export function costLines(state: NightState): string[] {
  const unknown = state.tirionUnknown > 0 ? `, ${state.tirionUnknown} runs unknown` : "";
  return [
    `Cost: ${usd(state.spend.usd)} for Omega`,
    `Tirion: ${state.tirionRuns} runs, about ${usd(state.tirionUsd)} by its own estimate${unknown}. This is part of your own AI plan, not a bill`,
  ];
}

export function sonarLine(state: NightState): string {
  const { before, after } = state;
  if (!after) return `SonarQube: ${before.open} open issues at the start`;
  const gate =
    after.gate === "OK" ? "passed" : after.gate === "ERROR" ? "failed" : "has no result yet";
  return `SonarQube: ${before.open} to ${after.open} open issues, gate ${gate}`;
}

export function countsLine(state: NightState): string {
  const amount = (...outcomes: Outcome[]) => amountOf(withOutcome(state, ...outcomes));
  const parts = [`Closed ${amount("closed")}`];
  if (amount("merged") !== "0") parts.push(`Merged, not confirmed ${amount("merged")}`);
  if (state.local) parts.push(`Fixed here ${amount("fixed")}`);
  parts.push(`Ready for you ${amount("ready")}`, `Needs you ${amount("needs-you", "error")}`);
  if (amount("has-pr") !== "0") parts.push(`Already has a pull request ${amount("has-pr")}`);
  if (amount("left-alone") !== "0") parts.push(`Left alone as before ${amount("left-alone")}`);
  return parts.join(", ");
}

/** Text from models and code can't tag people, close issues, add links or HTML on GitHub. */
export function plainMarkdown(text: string): string {
  return oneLine(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll("@", "@\u200b")
    .replaceAll("#", "#\u200b")
    .replaceAll("://", ":\u200b//")
    .replaceAll("](", "]\u200b(");
}
