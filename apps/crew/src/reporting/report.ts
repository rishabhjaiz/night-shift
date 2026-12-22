import { ruleName } from "../domain/issue.ts";
import {
  type JobRecord,
  type NightState,
  type Outcome,
  type Words,
  withOutcome,
} from "../domain/night.ts";
import { clock, costLines, plainMarkdown, sonarLine, usd } from "./format.ts";

function jobLines(job: JobRecord, project: string): string[] {
  const issues = job.issues
    .map(
      (key, i) =>
        `[issue ${i + 1}](https://sonarcloud.io/project/issues?id=${encodeURIComponent(project)}&open=${encodeURIComponent(key)})`,
    )
    .join(", ");
  const links = [
    ...(job.pr ? [`[PR ${job.pr.number}](${job.pr.url})`] : []),
    issues,
    ...(job.tries > 0
      ? [`[Tirion's reasoning](jobs/${job.id}/try-${job.tries}/reasoning.md)`]
      : []),
  ];
  return [
    `### ${plainMarkdown(job.path)}, ${ruleName(job.rule)}`,
    "",
    plainMarkdown(job.why),
    "",
    `- ${links.join(" · ")}`,
    `- ${job.tries} tries, ${usd(job.omegaUsd)} for Omega`,
    ...job.refusals.map((r) => `- Refused by ${r.by}: ${plainMarkdown(r.reason).slice(0, 400)}`),
    "",
  ];
}

export function reportMarkdown(state: NightState, words: Words): string {
  const section = (title: string, empty: string, ...outcomes: Outcome[]): string[] => {
    const jobs = withOutcome(state, ...outcomes);
    const body = jobs.flatMap((job) => jobLines(job, state.project));
    return [`## ${title} (${jobs.length})`, "", ...(jobs.length > 0 ? body : [empty, ""])];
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
