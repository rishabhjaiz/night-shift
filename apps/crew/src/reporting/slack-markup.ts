import type { SlackMessage } from "../domain/slack-message.ts";
import { oneLine } from "../platform/redact.ts";

/** Characters that mean something to Slack. Without this, code could tag the whole channel. */
export function escapeSlack(text: string): string {
  return oneLine(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function slackLink(url: string, label: string): string {
  return /^https:\/\/[^\s<>|]+$/.test(url) ? `<${url}|${escapeSlack(label)}>` : escapeSlack(label);
}

export type Block = SlackMessage["blocks"][number];

/** Slack takes at most 3000 characters in one section. */
export const MAX_SECTION = 2900;
const MAX_HEADER = 150;

const markdown = (text: string) => ({ type: "mrkdwn", text });
export const header = (text: string): Block => ({
  type: "header",
  text: { type: "plain_text", text: text.slice(0, MAX_HEADER) },
});
export const section = (text: string): Block => ({ type: "section", text: markdown(text) });
export const context = (text: string): Block => ({ type: "context", elements: [markdown(text)] });
export const DIVIDER: Block = { type: "divider" };

/** Facts side by side. Slack's own columns fall apart into a long list in a thread. */
export const row = (...facts: (string | false)[]): string => facts.filter(Boolean).join("  ·  ");

export function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return [hours > 0 && `${hours} h`, (minutes % 60 > 0 || hours === 0) && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");
}

/** The first sentence, cut if it is still too long. */
export function short(text: string, length: number): string {
  const [sentence = ""] = text.split(/(?<=[.!?])\s/);
  const line = sentence.length > length ? `${sentence.slice(0, length).trimEnd()}…` : sentence;
  return escapeSlack(line);
}

export const repoLink = (repo: string): string => slackLink(`https://github.com/${repo}`, repo);
