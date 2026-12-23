import { ruleName } from "../domain/issue.ts";
import { type Job, placeOf } from "../domain/job.ts";
import type { NightState } from "../domain/night.ts";
import type { SlackMessage } from "../domain/slack-message.ts";
import { clock, count } from "./format.ts";
import { codeBlock, escapeSlack } from "./slack-markup.ts";
import { byRule, statusLines } from "./slack-messages.ts";

const SHOWN_RULES = 10;

export function helpAnswer(names: string[]): string {
  return [
    "*What I can do*",
    "`/crew status`  how the last night went, or how this one is going",
    "`/crew settings`  show tonight.yml",
    "`/crew set merge when_green`  change one setting",
    "`/crew issues`  what the crew would work on with these settings",
    "",
    `You can change: ${names.map((name) => `\`${name}\``).join(", ")}`,
    "For a list, write `HIGH, MEDIUM`, or `all` for no filter.",
  ].join("\n");
}

export const settingsAnswer = (file: string, source: string): string =>
  `*${escapeSlack(file)}*\n${codeBlock(source)}`;

interface Changed {
  name: string;
  before: string;
  after: string;
  user: string;
  running: boolean;
}

export function changedAnswer({ name, before, after, user, running }: Changed): string {
  const who = /^[UW][A-Z0-9]+$/.test(user) ? `<@${user}>` : "Someone";
  const next = running ? " The night that is running keeps its own settings." : "";
  return `${who} changed *${name}* from \`${escapeSlack(before)}\` to \`${escapeSlack(after)}\`. It counts from the next night on.${next}`;
}

export function statusAnswer(
  state: NightState | null,
  running: boolean,
): { text: string; blocks?: SlackMessage["blocks"] } {
  if (!state) return { text: "There has been no night yet." };
  const { startedAt, endedAt, stopReason } = state;
  const current = running ? state.jobs.find((job) => job.outcome === null) : undefined;
  let title = `*Stopped before it finished*, started at ${clock(startedAt)}. Go on with \`npm run resume\``;
  if (endedAt !== null) {
    title = `*The last night is done*, ${clock(startedAt)} to ${clock(endedAt)}. Why it stopped: ${escapeSlack(stopReason ?? "unknown")}`;
  } else if (running) {
    title = `*Working since ${clock(startedAt)}*, until ${clock(state.stopAt)} at the latest`;
  }
  const now = current
    ? `\nNow: \`${escapeSlack(placeOf(current.paths))}\` ${escapeSlack(current.step || "planning")}`
    : "";
  const text = `${title}${now}`;
  return {
    text,
    blocks: [
      { type: "section", text: { type: "mrkdwn", text: `${text}\n\n${statusLines(state)}` } },
    ],
  };
}

export function issuesAnswer(total: number, jobs: Job[]): string {
  const rules = byRule(jobs);
  const lines = rules.slice(0, SHOWN_RULES).map(([rule, batches]) => {
    const issues = batches.reduce((sum, job) => sum + job.issues.length, 0);
    const severity = (batches[0]?.severity ?? "").toLowerCase();
    return `•  *${escapeSlack(ruleName(rule))}*  ·  ${escapeSlack(severity)}  ·  ${count(issues, "issue")} in ${count(batches.length, "batch", "batches")}`;
  });
  const more = rules.length - lines.length;
  return [
    `*${count(total, "open issue")} match your settings*, in ${count(jobs.length, "batch", "batches")}`,
    ...lines,
    ...(more > 0 ? [`…and ${count(more, "more rule")}`] : []),
  ].join("\n");
}
