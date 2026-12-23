import { basename } from "node:path";
import type { Config } from "../config/config.ts";
import { ruleName } from "../domain/issue.ts";
import {
  type JobRecord,
  type NightState,
  type Outcome,
  type Words,
  withOutcome,
} from "../domain/night.ts";
import type { SlackMessage } from "../domain/slack-message.ts";
import { clock, count, countsLine, issuesIn, usd } from "./format.ts";
import { escapeSlack, slackLink } from "./slack-markup.ts";

type Block = SlackMessage["blocks"][number];

/** Slack takes at most 3000 characters in one section. */
const MAX_SECTION = 2900;
const MAX_HEADER = 150;
const SHOWN_RULES = 8;
const SHOWN_LINKS = 5;
const SHOWN_FILES = 2;

const markdown = (text: string) => ({ type: "mrkdwn", text });
const header = (text: string): Block => ({
  type: "header",
  text: { type: "plain_text", text: text.slice(0, MAX_HEADER) },
});
const section = (text: string): Block => ({ type: "section", text: markdown(text) });
const context = (text: string): Block => ({ type: "context", elements: [markdown(text)] });
const DIVIDER: Block = { type: "divider" };

/** Facts side by side. Slack's own columns fall apart into a long list in a thread. */
const row = (...facts: (string | false)[]): string => facts.filter(Boolean).join("  ·  ");

function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return [hours > 0 && `${hours} h`, (minutes % 60 > 0 || hours === 0) && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");
}

function short(text: string, length: number): string {
  const [sentence = ""] = text.split(/(?<=[.!?])\s/);
  const line = sentence.length > length ? `${sentence.slice(0, length).trimEnd()}…` : sentence;
  return escapeSlack(line);
}
const repoLink = (repo: string): string => slackLink(`https://github.com/${repo}`, repo);

export function startMessage(config: Config, issues: number, jobs: number): SlackMessage {
  const { target, budget } = config;
  const filters = [...config.issues.softwareQuality, ...config.issues.severity];
  const wanted = filters.map((word) => word[0] + word.slice(1).toLowerCase()).join(", ");
  const end = clock(Date.now() + config.stopAfterMs);
  return {
    text: `Night shift started on ${escapeSlack(target.repo)}`,
    blocks: [
      header("🌙  Night shift started"),
      section(
        `*${count(issues, "issue")}* to fix in ${repoLink(target.repo)}, in ${count(jobs, "batch", "batches")}`,
      ),
      context(
        row(
          escapeSlack(wanted || "Every severity"),
          `Until ${end} at the latest`,
          config.merge === "never" ? "You merge" : "Merges when every check passes",
          `At most ${usd(budget.omegaUsd)} and ${budget.tirionRuns} Tirion runs`,
        ),
      ),
    ],
  };
}

/** The rule with the most issues first. */
export function byRule<T extends { rule: string; issues: unknown[] }>(jobs: T[]): [string, T[]][] {
  const size = (all: T[]) => all.reduce((sum, { issues }) => sum + issues.length, 0);
  const rules = new Map<string, T[]>();
  for (const job of jobs) rules.set(job.rule, [...(rules.get(job.rule) ?? []), job]);
  return [...rules].sort(([, a], [, b]) => size(b) - size(a));
}

function files(jobs: JobRecord[]): string {
  const names = jobs.flatMap(({ paths }) => paths.map((path) => short(basename(path), 50)));
  const more = names.length - SHOWN_FILES;
  return names.slice(0, SHOWN_FILES).join(", ") + (more > 0 ? ` and ${more} more` : "");
}

function links(jobs: JobRecord[]): string {
  const prs = jobs.flatMap(({ pr }) => (pr ? [slackLink(pr.url, `#${pr.number}`)] : []));
  const more = prs.length - SHOWN_LINKS;
  return prs.slice(0, SHOWN_LINKS).join(" ") + (more > 0 ? ` and ${more} more` : "");
}

/** One line for each rule, with its pull requests or its files. */
function ruleLine([rule, jobs]: [string, JobRecord[]], withReason: boolean): string {
  const where = withReason ? files(jobs) : links(jobs) || files(jobs);
  const line = `•  ${row(`*${escapeSlack(ruleName(rule))}*`, count(issuesIn(jobs), "issue"), where)}`;
  const [first] = jobs;
  if (!withReason || !first) return line;
  const place = jobs.length > 1 ? `${short(basename(first.paths[0] ?? ""), 50)}: ` : "";
  return `${line}\n      _${place}${short(first.why, 90)}_`;
}

function list(title: string, jobs: JobRecord[], withReason = false): Block[] {
  if (jobs.length === 0) return [];
  const rules = byRule(jobs);
  let text = `*${title}*`;
  let shown = 0;
  for (const rule of rules.slice(0, SHOWN_RULES)) {
    const line = `\n${ruleLine(rule, withReason)}`;
    if (text.length + line.length > MAX_SECTION) break;
    text += line;
    shown += 1;
  }
  const more = rules.length - shown;
  return [section(more > 0 ? `${text}\n…and ${count(more, "more rule")} in the report` : text)];
}

const GATES: Record<string, string> = { OK: "✅ Gate passed", ERROR: "❌ Gate failed" };

/** The numbers of a night in two lines, also while it still runs. */
export function statusLines(state: NightState): string {
  const amount = (...outcomes: Outcome[]) => issuesIn(withOutcome(state, ...outcomes));
  const { before, after, spend, tirionRuns } = state;
  const skipped = amount("has-pr");
  const leftAlone = amount("left-alone");
  return [
    row(
      `*${amount("closed", "merged", "fixed")}* fixed`,
      `*${amount("ready")}* ready to merge`,
      `*${amount("needs-you", "error")}* need you`,
      skipped > 0 && `${skipped} already in a pull request`,
      leftAlone > 0 && `${leftAlone} left alone as before`,
    ),
    row(
      after
        ? `SonarQube *${before.open} → ${after.open}* open`
        : `SonarQube ${before.open} open at the start`,
      GATES[(after ?? before).gate ?? ""] ?? "No gate result yet",
      `${usd(spend.usd)} for Omega`,
      count(tirionRuns, "Tirion run"),
    ),
  ].join("\n");
}

export function summaryMessage(state: NightState, words: Words): SlackMessage {
  const { startedAt, restarts, mergingStopped, tirionUsd, tirionUnknown } = state;
  const end = state.endedAt ?? Date.now();
  const of = (...outcomes: Outcome[]) => withOutcome(state, ...outcomes);
  const fixed = of("closed", "merged", "fixed");
  const unknown = tirionUnknown > 0 && `, ${count(tirionUnknown, "run")} unknown`;
  return {
    text: `Night shift finished. ${countsLine(state)}`,
    blocks: [
      header(`☀️  Night shift finished: ${count(issuesIn(fixed), "issue")} fixed`),
      section(statusLines(state)),
      ...(mergingStopped ? [section(`⚠️  No more merges: ${short(mergingStopped, 200)}`)] : []),
      DIVIDER,
      ...list("🔎  Needs you", of("needs-you", "error"), true),
      ...list("👀  Ready to merge", of("ready")),
      ...list("✅  Fixed", fixed),
      section(
        [
          `*Best catch:* ${short(words.best_catch, 200)}`,
          // The line about merging has said it already.
          ...(mergingStopped ? [] : [`*What went wrong:* ${short(words.went_wrong, 200)}`]),
        ].join("\n"),
      ),
      context(
        row(
          repoLink(state.repo),
          `${clock(startedAt)} to ${clock(end)}, ${duration(end - startedAt)}`,
          `Ended because ${short(state.stopReason ?? "of an unknown reason", 100)}`,
          restarts.length > 0 && `Restarted ${count(restarts.length, "time")} and went on`,
          `Tirion's own estimate ${usd(tirionUsd)}${unknown || ""}, part of your AI plan`,
        ),
      ),
    ],
  };
}
