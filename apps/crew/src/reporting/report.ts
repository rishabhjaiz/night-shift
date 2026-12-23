import { ruleName } from "../domain/issue.ts";
import { placeOf } from "../domain/job.ts";
import {
  type JobRecord,
  type NightState,
  type Outcome,
  type Words,
  withOutcome,
} from "../domain/night.ts";
import { amountOf, clock, costLines, count, plainMarkdown, sonarLine, usd } from "./format.ts";
import { issueLink } from "./pull-request.ts";

function jobLines(job: JobRecord, project: string): string[] {
  const issues = job.issues
    .map((key, i) => `[issue ${i + 1}](${issueLink(project, key)})`)
    .join(", ");
  const links = [
    ...(job.pr ? [`[PR ${job.pr.number}](${job.pr.url})`] : []),
    issues,
    ...(job.tries > 0
      ? [`[Tirion's reasoning](jobs/${job.id}/try-${job.tries}/reasoning.md)`]
      : []),
  ];
  return [
    `### ${plainMarkdown(placeOf(job.paths))}, ${ruleName(job.rule)}`,
    "",
    plainMarkdown(job.why),
    "",
    ...(job.paths.length > 1
      ? [`- Files: ${job.paths.map((path) => plainMarkdown(path)).join(", ")}`]
      : []),
    `- ${links.join(" · ")}`,
    `- ${count(job.tries, "try", "tries")}, ${usd(job.omegaUsd)} for Omega`,
    ...job.refusals.map((r) => `- Refused by ${r.by}: ${plainMarkdown(r.reason).slice(0, 400)}`),
    "",
  ];
}

/** Nothing happened to these tonight, so one line for each is enough. */
function skippedLines(jobs: JobRecord[]): string[] {
  if (jobs.length === 0) return [];
  return [
    `## Already has a pull request (${amountOf(jobs)})`,
    "",
    "Left out, because a pull request of an earlier night is still open. Merge or close it.",
    "",
    ...jobs.map((job) => `- ${plainMarkdown(placeOf(job.paths))}, ${ruleName(job.rule)}`),
    "",
  ];
}

function leftAloneLines(jobs: JobRecord[], project: string): string[] {
  if (jobs.length === 0) return [];
  return [
    `## Left alone, as in an earlier night (${amountOf(jobs)})`,
    "",
    "The Planner decided this before, and the code is still the same. If you agree, accept the issue or mark it as a false positive in SonarQube. Then it does not come back.",
    "",
    ...jobs.map((job) => {
      const link = `[${ruleName(job.rule)}](${issueLink(project, job.issues[0] ?? "")})`;
      return `- ${plainMarkdown(placeOf(job.paths))}, ${link}: ${plainMarkdown(job.why)}`;
    }),
    "",
  ];
}

export function reportMarkdown(state: NightState, words: Words): string {
  const section = (title: string, empty: string, ...outcomes: Outcome[]): string[] => {
    const jobs = withOutcome(state, ...outcomes);
    const body = jobs.flatMap((job) => jobLines(job, state.project));
    return [`## ${title} (${amountOf(jobs)})`, "", ...(jobs.length > 0 ? body : [empty, ""])];
  };
  const fixed = withOutcome(state, "closed", "merged", "ready", "fixed").length;
  const perFix = fixed > 0 ? [`- Omega, per finished fix: ${usd(state.spend.usd / fixed)}`] : [];
  return [
    `# Morning report: ${plainMarkdown(state.repo)}`,
    "",
    plainMarkdown(words.headline),
    "",
    `${clock(state.startedAt)} to ${clock(state.endedAt ?? Date.now())}. Stopped because: ${plainMarkdown(state.stopReason ?? "unknown")}`,
    "",
    ...section("Needs you", "Nothing needs you.", "needs-you", "error"),
    ...(state.local
      ? section("Fixed on this computer", "Nothing was fixed.", "fixed")
      : [
          ...section("Closed", "Nothing was closed.", "closed"),
          ...section("Merged, SonarQube has not confirmed it yet", "None.", "merged"),
          ...section("Ready for you", "No pull request is waiting.", "ready"),
        ]),
    ...(withOutcome(state, "split").length > 0
      ? section("Split up, each file was tried alone", "", "split")
      : []),
    ...skippedLines(withOutcome(state, "has-pr")),
    ...leftAloneLines(withOutcome(state, "left-alone"), state.project),
    "## SonarQube",
    "",
    sonarLine(state),
    "",
    "## What went wrong",
    "",
    plainMarkdown(words.went_wrong),
    "",
    ...(state.mergingStopped
      ? [`- Merging was stopped: ${plainMarkdown(state.mergingStopped)}`]
      : []),
    ...state.restarts.map(
      (r) =>
        `- Last sign of life ${clock(Date.parse(r.lastSeen))}, continued ${clock(Date.parse(r.at))}. Last step: ${plainMarkdown(r.step)}`,
    ),
    "",
    "## Best catch",
    "",
    plainMarkdown(words.best_catch),
    "",
    "## Cost",
    "",
    ...costLines(state).map((line) => `- ${line}`),
    ...Object.entries(state.usdByAgent).map(([name, amount]) => `- ${name}: ${usd(amount)}`),
    ...perFix,
    "",
  ].join("\n");
}
