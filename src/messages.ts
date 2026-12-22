import type { Config } from "./config.ts";
import { escapeSlack, slackLink } from "./slack.ts";
import type { JobRecord, NightState, Outcome } from "./state.ts";

export const ruleName = (rule: string): string => rule.slice(rule.indexOf(":") + 1);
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
  error: "Error",
};

export const withOutcome = (state: NightState, ...outcomes: Outcome[]): JobRecord[] =>
  state.jobs.filter((job) => job.outcome !== null && outcomes.includes(job.outcome));

export function startMessage(config: Config, issues: number, jobs: number): string {
  const { target, budget } = config;
  const filters = [...config.issues.softwareQuality, ...config.issues.severity].join(", ");
  return [
    `*Debt Crew has started* on ${escapeSlack(target.repo)}`,
    `${issues} open issues match (${escapeSlack(filters || "no filters")}), in ${jobs} jobs`,
    `Limits: ${Math.round(config.stopAfterMs / 60_000)} minutes, ${usd(budget.omegaUsd)} for Omega, ${budget.tirionRuns} Tirion runs. Merging: ${config.merge === "never" ? "off" : "when green"}`,
  ].join("\n");
}

const place = (job: JobRecord): string =>
  `\`${escapeSlack(job.path)}\` ${escapeSlack(ruleName(job.rule))}`;
const prLink = (job: JobRecord): string =>
  job.pr ? `  ${slackLink(job.pr.url, `PR ${job.pr.number}`)}` : "";
const short = (text: string, length = 300): string => {
  const line = escapeSlack(text);
  return line.length > length ? `${line.slice(0, length)}…` : line;
};

export function jobMessage(job: JobRecord): string {
  const tries = job.tries > 0 ? `, ${job.tries} ${job.tries === 1 ? "try" : "tries"}` : "";
  return [
    `*${OUTCOMES[job.outcome ?? "error"]}*  ${place(job)}${prLink(job)}`,
    short(job.why),
    `_${usd(job.omegaUsd)} for Omega${tries}_`,
  ].join("\n");
}

export function restartMessage(restart: NightState["restarts"][number]): string {
  return `*Back after a stop.* Last sign of life ${clock(Date.parse(restart.lastSeen))}, continued ${clock(Date.parse(restart.at))}. Last step: ${short(restart.step)}`;
}

/** The words of the Reporter. Null when it had nothing usable to say. */
export interface Words {
  headline: string;
  best_catch: string;
  went_wrong: string;
}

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

export function summaryMessage(state: NightState, words: Words): string {
  const needs = withOutcome(state, "needs-you", "error");
  const shown = needs.slice(0, 10);
  return [
    `*Night shift done: ${clock(state.startedAt)} to ${clock(state.endedAt ?? Date.now())}*`,
    short(words.headline),
    "",
    `*${countsLine(state)}*`,
    escapeSlack(sonarLine(state)),
    `Best catch: ${short(words.best_catch)}`,
    `What went wrong: ${short(words.went_wrong)}`,
    `Why it stopped: ${short(state.stopReason ?? "unknown")}`,
    ...costLines(state).map(escapeSlack),
    ...(shown.length > 0
      ? [
          "",
          "*Needs you first:*",
          ...shown.map((job) => `• ${place(job)}  ${short(job.why, 140)}${prLink(job)}`),
        ]
      : []),
    ...(needs.length > shown.length
      ? [`…and ${needs.length - shown.length} more in the report`]
      : []),
  ].join("\n");
}
