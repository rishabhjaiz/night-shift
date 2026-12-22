import { type NightState, type Outcome, withOutcome } from "../domain/night.ts";
import { oneLine } from "../platform/redact.ts";

export const usd = (amount: number): string => `$${amount.toFixed(2)}`;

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
  const count = (...outcomes: Outcome[]) => withOutcome(state, ...outcomes).length;
  const parts = [`Closed ${count("closed")}`];
  if (count("merged") > 0) parts.push(`Merged, not confirmed ${count("merged")}`);
  if (state.local) parts.push(`Fixed here ${count("fixed")}`);
  parts.push(`Ready for you ${count("ready")}`, `Needs you ${count("needs-you", "error")}`);
  return parts.join("   ");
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
