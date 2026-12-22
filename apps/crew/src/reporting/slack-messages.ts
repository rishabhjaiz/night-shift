import type { Config } from "../config/config.ts";
import { ruleName } from "../domain/issue.ts";
import { type JobRecord, type NightState, type Words, withOutcome } from "../domain/night.ts";
import { clock, costLines, countsLine, OUTCOMES, sonarLine, usd } from "./format.ts";
import { escapeSlack, slackLink } from "./slack-markup.ts";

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
