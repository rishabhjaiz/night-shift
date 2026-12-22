import { type Job, placeOf } from "../domain/job.ts";
import type { NightState } from "../domain/night.ts";
import type { SlackMessage } from "../domain/slack-message.ts";
import { clock } from "./format.ts";
import { codeBlock, escapeSlack } from "./slack-markup.ts";
import { statusFacts } from "./slack-messages.ts";

const SHOWN_JOBS = 10;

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
  let title = `*Stopped before it finished*, started at ${clock(startedAt)}. Go on with \`npm run crew -- --resume\``;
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
    blocks: [{ type: "section", text: { type: "mrkdwn", text } }, ...statusFacts(state)],
  };
}

export function issuesAnswer(total: number, jobs: Job[]): string {
  const lines = jobs
    .slice(0, SHOWN_JOBS)
    .map(
      (job) =>
        `• ${escapeSlack(`${job.severity} ${job.rule}`)}  \`${escapeSlack(placeOf(job.paths))}\``,
    );
  const more = jobs.length - lines.length;
  return [
    `*${total} open issues match your settings, in ${jobs.length} batches*`,
    ...lines,
    ...(more > 0 ? [`…and ${more} more batches`] : []),
  ].join("\n");
}
