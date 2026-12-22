import { basename } from "node:path";
import type { Config } from "../config/config.ts";
import { ruleName } from "../domain/issue.ts";
import { placeOf } from "../domain/job.ts";
import {
  type JobRecord,
  type NightState,
  type Outcome,
  type Words,
  withOutcome,
} from "../domain/night.ts";
import type { SlackMessage } from "../domain/slack-message.ts";
import { clock, countsLine, usd } from "./format.ts";
import { escapeSlack, slackLink } from "./slack-markup.ts";

type Block = SlackMessage["blocks"][number];

/** Slack takes at most 3000 characters in one section, and these stay well below it. */
const SHOWN = 8;
const MAX_HEADER = 150;

const markdown = (text: string) => ({ type: "mrkdwn", text });
const header = (text: string): Block => ({
  type: "header",
  text: { type: "plain_text", text: text.slice(0, MAX_HEADER) },
});
const section = (text: string): Block => ({ type: "section", text: markdown(text) });
const context = (text: string): Block => ({ type: "context", elements: [markdown(text)] });
const DIVIDER: Block = { type: "divider" };

/** A small table with two columns. */
const facts = (...pairs: [string, string][]): Block => ({
  type: "section",
  fields: pairs.map(([name, value]) => markdown(`*${name}*\n${value}`)),
});

const count = (amount: number, one: string, many = `${one}s`): string =>
  `${amount} ${amount === 1 ? one : many}`;

function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return [hours > 0 && `${hours} h`, (minutes % 60 > 0 || hours === 0) && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");
}

const short = (text: string, length = 300): string => {
  const line = escapeSlack(text);
  return line.length > length ? `${line.slice(0, length)}…` : line;
};
const repoLink = (repo: string): string => slackLink(`https://github.com/${repo}`, repo);
const issuesIn = (jobs: JobRecord[]): number =>
  jobs.reduce((sum, job) => sum + job.issues.length, 0);

export function startMessage(config: Config, issues: number, jobs: number): SlackMessage {
  const { target, budget } = config;
  const filters = [...config.issues.softwareQuality, ...config.issues.severity];
  const wanted = filters.map((word) => word[0] + word.slice(1).toLowerCase()).join(", ");
  const end = clock(Date.now() + config.stopAfterMs);
  return {
    text: `Night shift started on ${escapeSlack(target.repo)}`,
    blocks: [
      header("🌙  Night shift started"),
      section(`Working on ${repoLink(target.repo)}. The report comes here when it is done.`),
      facts(
        ["To fix", `${count(issues, "issue")} in ${count(jobs, "batch", "batches")}`],
        ["Severity", escapeSlack(wanted || "All")],
        ["Ends", `${end} at the latest`],
        ["Merging", config.merge === "never" ? "Off, you merge" : "When every check passes"],
      ),
      context(`Limits: ${usd(budget.omegaUsd)} for Omega, ${budget.tirionRuns} Tirion runs`),
    ],
  };
}

/** One line for each job, without its folders: the pull request has the whole path. */
function lines(jobs: JobRecord[], withReason: boolean): string {
  const shown = jobs.slice(0, SHOWN).map((job) => {
    const [first = "", ...more] = job.paths;
    const place = short(placeOf([basename(first), ...more]), 90);
    const pr = job.pr ? `  ·  ${slackLink(job.pr.url, `PR ${job.pr.number}`)}` : "";
    const reason = withReason ? `\n      ${short(job.why, 160)}` : "";
    return `•  *${escapeSlack(ruleName(job.rule))}*  ${place}${pr}${reason}`;
  });
  const more = jobs.length - shown.length;
  return [...shown, ...(more > 0 ? [`…and ${more} more in the report`] : [])].join("\n");
}

const GATES: Record<string, string> = { OK: "✅ Passed", ERROR: "❌ Failed" };

/** The numbers of a night, also while it still runs. */
export function statusFacts(state: NightState): Block[] {
  const fixed = withOutcome(state, "closed", "merged", "fixed");
  const needs = withOutcome(state, "needs-you", "error");
  const { before, after, spend, tirionRuns } = state;
  const open = after ? `${before.open} → *${after.open}*` : `${before.open} at the start`;
  return [
    facts(
      ["Fixed", `${count(issuesIn(fixed), "issue")} in ${count(fixed.length, "batch", "batches")}`],
      ["Open in SonarQube", open],
      ["Ready to merge", count(withOutcome(state, "ready").length, "pull request")],
      ["Quality gate", GATES[(after ?? before).gate ?? ""] ?? "No result yet"],
      ["Needs you", count(needs.length, "batch", "batches")],
      ["Cost", `${usd(spend.usd)} for Omega, ${count(tirionRuns, "Tirion run")}`],
    ),
  ];
}

export function summaryMessage(state: NightState, words: Words): SlackMessage {
  const end = state.endedAt ?? Date.now();
  const list = (title: string, withReason: boolean, ...outcomes: Outcome[]): Block[] => {
    const jobs = withOutcome(state, ...outcomes);
    return jobs.length > 0 ? [section(`*${title}*\n${lines(jobs, withReason)}`)] : [];
  };
  const fixed = issuesIn(withOutcome(state, "closed", "merged", "fixed"));
  const { restarts, mergingStopped, tirionUsd, tirionUnknown } = state;
  const notes = [
    `Stopped because ${short(state.stopReason ?? "of an unknown reason")}`,
    ...(mergingStopped ? [`⚠️ No more merges: ${short(mergingStopped)}`] : []),
    ...(restarts.length > 0 ? [`Restarted ${count(restarts.length, "time")} and went on`] : []),
    `Tirion's own estimate: ${usd(tirionUsd)}${tirionUnknown > 0 ? `, ${count(tirionUnknown, "run")} unknown` : ""}. Part of your AI plan, not a bill`,
  ];
  return {
    text: `Night shift finished. ${countsLine(state).replaceAll("   ", ", ")}`,
    blocks: [
      header(`☀️  Night shift finished: ${count(fixed, "issue")} fixed`),
      section(
        `${repoLink(state.repo)}  ·  ${clock(state.startedAt)} to ${clock(end)} (${duration(end - state.startedAt)})\n${short(words.headline)}`,
      ),
      ...statusFacts(state),
      DIVIDER,
      ...list("🔎  Needs you", true, "needs-you", "error"),
      ...list("👀  Ready to merge", false, "ready"),
      ...list("✅  Fixed and merged", false, "closed", "merged", "fixed"),
      section(
        `*Best catch*\n${short(words.best_catch)}\n\n*What went wrong*\n${short(words.went_wrong)}`,
      ),
      context(notes.join("\n")),
    ],
  };
}
