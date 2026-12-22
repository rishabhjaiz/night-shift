import { oneLine } from "../platform/redact.ts";

/** Characters that mean something to Slack. Without this, code could tag the whole channel. */
export function escapeSlack(text: string): string {
  return oneLine(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function slackLink(url: string, label: string): string {
  return /^https:\/\/[^\s<>|]+$/.test(url) ? `<${url}|${escapeSlack(label)}>` : escapeSlack(label);
}

/** Text over several lines, shown as it is. */
export function codeBlock(text: string): string {
  const lines = text.trimEnd().split("\n");
  const clean = lines.map((line) => (/^ */.exec(line)?.[0] ?? "") + escapeSlack(line));
  return `\`\`\`\n${clean.join("\n").replaceAll("```", "'''")}\n\`\`\``;
}
