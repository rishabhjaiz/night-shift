import type { Config } from "../config/config.ts";
import { durationText } from "../config/duration.ts";
import { ruleName } from "../domain/issue.ts";
import { type Job, placeOf } from "../domain/job.ts";
import { type NightNow, type NightState, withOutcome } from "../domain/night.ts";
import type { SlackMessage } from "../domain/slack-message.ts";
import { clock, count, issuesIn, usd } from "./format.ts";
import {
  type Block,
  context,
  duration,
  escapeSlack,
  header,
  repoLink,
  row,
  section,
  short,
  slackLink,
} from "./slack-markup.ts";
import { byRule, nightBlocks } from "./slack-messages.ts";

const SHOWN_RULES = 10;
const SHOWN_PRS = 15;

const code = (text: string): string => `\`${escapeSlack(text).replaceAll("`", "'")}\``;
const answer = (text: string, ...blocks: Block[]): SlackMessage => ({ text, blocks });
/** An answer of one or two sentences. */
const say = (text: string, ...hints: string[]): SlackMessage =>
  answer([text, ...hints].join(" "), section(text), ...hints.map(context));

export function helpAnswer(unknown = ""): SlackMessage {
  const lines = (rows: [string, string][]) =>
    rows.map(([command, what]) => `\`/crew ${command}\`  ${what}`).join("\n");
  const intro = unknown ? `I don't know ${code(unknown.slice(0, 40))}. ` : "";
  return answer(
    `${intro}What I can do: status, prs, issues, settings, set, stop`,
    ...(unknown ? [section(`${intro}This is what I can do:`)] : [header("What I can do")]),
    section(
      `*Follow the night*\n${lines([
        ["status", "How it is going, or how the last one went"],
        ["prs", "Pull requests that wait for you"],
        ["stop", "Finish the current batch, send the report and stop"],
      ])}`,
    ),
    section(
      `*Plan the next one*\n${lines([
        ["issues", "What the crew would work on"],
        ["settings", "What it may do, and its limits"],
        ["set severity BLOCKER, HIGH", "Change one setting"],
      ])}`,
    ),
    context("A night is started on the computer it runs on, with `npm start`"),
  );
}

/** The steps of a job in words for someone who doesn't know the code. */
const STEPS: Record<string, string> = {
  planned: "picked, Tirion is next",
  tirion: "Tirion is changing the code",
  checks: "the tests, the lint and the Reviewer check the change",
  skeptic: "the Skeptic tries to break the change",
  "pull request": "opening the pull request",
};

function nowLine({ state, stopping, last }: NightNow): string {
  if (state?.stopReason) return "*Now:* writing the report";
  const job = state?.jobs.find(({ outcome }) => outcome === null);
  let now = job
    ? `${code(placeOf(job.paths))}  ${escapeSlack(STEPS[job.step] ?? job.step)}`
    : "choosing the next batch";
  if (last?.type === "waiting") {
    now = `⏸️  something it needs didn't work at ${clock(last.at)}. ${escapeSlack(last.message)}`;
  }
  return `*Now:* ${now}${stopping ? "\n🛑  Someone asked it to stop, so this is the last batch" : ""}`;
}

function day(ms: number): string {
  const date = new Date(ms);
  if (date.toDateString() === new Date().toDateString()) return "Today";
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function settingUp({ startedAt, stopping }: NightNow): SlackMessage {
  return answer(
    "The crew is getting ready",
    header("🌙  Getting ready"),
    section(
      stopping
        ? "🛑  Someone asked it to stop, so it ends before the first batch"
        : "*Now:* running the project's own tests and lint on the untouched code. A fix only counts if they passed before it",
    ),
    context(row(`Started at ${clock(startedAt)}`, "This can take 10 minutes")),
  );
}

function headline(state: NightState, running: boolean): string {
  if (running) return "🌙  The crew is working";
  if (state.endedAt === null) return "⚠️  The night was cut off";
  const fixed = issuesIn(withOutcome(state, "closed", "merged", "fixed"));
  return `☀️  The last night is done: ${count(fixed, "issue")} fixed`;
}

export function statusAnswer(night: NightNow | null): SlackMessage {
  if (night?.running && !night.state) return settingUp(night);
  const failed = night?.failedStart
    ? `⚠️  A night started at ${clock(night.failedStart)} ended before its first batch. The terminal it was started in says why`
    : "";
  if (!night?.state) {
    return say(
      failed || "There has been no night yet.",
      "Start one on the computer with `npm start`",
    );
  }
  const { state, running } = night;
  const { startedAt, endedAt, stopAt, stopReason } = state;
  const title = headline(state, running);
  const left = stopAt - Date.now();
  const times = endedAt
    ? `${day(startedAt)}, ${clock(startedAt)} to ${clock(endedAt)}`
    : `Started ${clock(startedAt)}`;
  return answer(
    title,
    ...(failed ? [section(failed)] : []),
    header(title),
    ...(running ? [section(nowLine(night))] : []),
    ...(!running && endedAt === null
      ? [section("Nothing is lost. Go on with `npm run resume` on the computer")]
      : []),
    ...nightBlocks(state),
    context(
      row(
        repoLink(state.repo),
        times,
        running && !stopReason && left > 0 && `${duration(left)} left, until ${clock(stopAt)}`,
        running && !stopReason && left <= 0 && "Time is up, this is the last batch",
        endedAt !== null && `Ended because ${short(stopReason ?? "of an unknown reason", 100)}`,
      ),
    ),
  );
}

interface Found {
  jobs: Job[];
  total: number;
  read: number;
  skipped: number;
  inPr: number | null;
  alone: number;
}

export function issuesAnswer({ jobs, total, read, skipped, inPr, alone }: Found): SlackMessage {
  const amount = jobs.reduce((sum, job) => sum + job.issues.length, 0);
  const rules = byRule(jobs);
  const lines = rules.slice(0, SHOWN_RULES).map(([rule, batches]) => {
    const issues = batches.reduce((sum, job) => sum + job.issues.length, 0);
    const severity = (batches[0]?.severity ?? "").toLowerCase();
    const size = `${count(issues, "issue")} in ${count(batches.length, "batch", "batches")}`;
    return `•  ${row(`*${escapeSlack(ruleName(rule))}*`, escapeSlack(severity), size)}`;
  });
  const more = rules.length - lines.length;
  if (more > 0) lines.push(`…and ${count(more, "more rule")}`);
  const title =
    amount > 0 ? `${count(amount, "issue")} for the next night` : "Nothing for the next night";
  const rest =
    total === 0
      ? "No open issue matches your settings. Look at the filters with `/crew settings`"
      : "Every issue that matches is taken care of or left alone on purpose. `/crew prs` shows the pull requests";
  return answer(
    title,
    header(`🗂️  ${title}`),
    section(lines.join("\n") || rest),
    context(
      row(
        `${count(total, "open issue")} ${total === 1 ? "matches" : "match"} your settings`,
        inPr !== null && inPr > 0 && `${inPr} already in a pull request`,
        inPr === null && "GitHub didn't answer, so some may have a pull request already",
        skipped > 0 && `${skipped} in skipped paths`,
        read < total && `Only the first ${read} were read`,
        alone > 0 && `${alone} left alone last time, until their code changes`,
      ),
    ),
  );
}

export function prsAnswer(repo: string, prs: { number: number; title: string; url: string }[]) {
  const all = slackLink(`https://github.com/${repo}/pulls`, "All pull requests on GitHub");
  if (prs.length === 0) return say("No pull request of the crew is open.", all);
  const lines = prs
    .slice(0, SHOWN_PRS)
    .map(({ number, title, url }) => `•  ${slackLink(url, `#${number}`)}  ${short(title, 90)}`);
  const more = prs.length - lines.length;
  if (more > 0) lines.push(`…and ${more} more`);
  const title = `${count(prs.length, "pull request")} open`;
  return answer(
    title,
    header(`👀  ${title}`),
    section(lines.join("\n")),
    context(row(all, "The newest first")),
  );
}

export function settingsAnswer(file: string, config: Config, running: boolean): SlackMessage {
  const { issues, budget, screenshots } = config;
  const list = (values: string[], none = "all"): string => values.join(", ") || none;
  const group = (title: string, rows: [string, string][]) =>
    section(
      `*${title}*\n${rows.map(([name, value]) => `${code(name)}  ${short(value, 200)}`).join("\n")}`,
    );
  return answer(
    "Settings for the next night",
    header("⚙️  Settings for the next night"),
    group("Which issues", [
      ["severity", list(issues.severity)],
      ["software_quality", list(issues.softwareQuality)],
      ["rules", list(issues.rules)],
      ["tags", list(issues.tags)],
      ["languages", list(issues.languages)],
      ["skip_paths", list(issues.skipPaths, "none")],
    ]),
    group("What it may do", [
      [
        "merge",
        config.merge === "never"
          ? "never, you merge"
          : "when_green, it merges when all checks pass",
      ],
      ["max_repair_tries", String(config.maxRepairTries)],
    ]),
    group("Limits", [
      ["stop_after", durationText(config.stopAfterMs)],
      ["omega_usd", usd(budget.omegaUsd)],
      ["tirion_runs", String(budget.tirionRuns)],
      [
        "every",
        screenshots ? `a picture every ${durationText(screenshots.everyMs)}` : "no pictures",
      ],
    ]),
    context(
      row(
        repoLink(config.target.repo),
        "Change one with `/crew set stop_after 2h`",
        `The repo and its commands can only be changed in ${escapeSlack(file)}`,
        running && "The night that is running keeps the settings it started with",
      ),
    ),
  );
}

/** Someone named a setting without a new value. */
export const settingAnswer = (setting: { name: string; now: string; example: string }) =>
  say(
    `${code(setting.name)} is ${code(setting.now)} now`,
    `Change it, for example with \`/crew set ${setting.name} ${setting.example}\``,
  );

interface Changed {
  name: string;
  before: string;
  after: string;
}

const person = (user: string): string => (/^[UW][A-Z0-9]+$/.test(user) ? `<@${user}>` : "Someone");

export const sameAnswer = ({ name, after }: Changed): SlackMessage =>
  say(`${code(name)} is ${code(after)} already. Nothing changed.`);

export function changedAnswer(
  { name, before, after }: Changed,
  user: string,
  running: boolean,
): SlackMessage {
  const merges = name === "merge" && after === "when_green";
  return say(
    `⚙️  ${person(user)} changed ${code(name)} from ${code(before)} to ${code(after)}`,
    row(
      "It counts from the next night on",
      running && "The night that is running keeps its own settings",
      merges && "The crew will merge on its own when all checks pass",
    ),
  );
}

export function stopAnswer(night: NightNow | null, user: string): SlackMessage & { ask: boolean } {
  const no = (text: string) => ({ ...say(text), ask: false });
  if (!night?.running) return no("No night is running, so there is nothing to stop.");
  if (night.state?.stopReason) return no("The night is over already. The report is on its way.");
  if (night.stopping) return no("Someone asked for that already. It stops after this batch.");
  const next = night.state
    ? "It finishes the batch it is working on first, then the report comes. That can take some minutes"
    : "It is still getting ready, and ends before the first batch";
  return { ...say(`🛑  ${person(user)} asked the crew to stop`, next), ask: true };
}

export const startAnswer = (night: NightNow | null): SlackMessage =>
  night?.running
    ? say("A night is running already.", "See how it is going with `/crew status`")
    : say(
        "I can't start a night from Slack.",
        "On the computer, `npm start` begins a new one and `npm run resume` goes on with one that was cut off",
      );

export const problemAnswer = (message: string, hint = ""): SlackMessage =>
  say(`⚠️  That didn't work. ${escapeSlack(message)}`, ...(hint ? [hint] : []));
