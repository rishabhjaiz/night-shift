import { oneLine } from "../platform/redact.ts";

/** Characters that mean something to Slack. Without this, code could tag the whole channel. */
export function escapeSlack(text: string): string {
  return oneLine(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function slackLink(url: string, label: string): string {
  return /^https:\/\/[^\s<>|]+$/.test(url) ? `<${url}|${escapeSlack(label)}>` : escapeSlack(label);
}
