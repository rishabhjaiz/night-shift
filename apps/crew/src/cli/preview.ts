import type { Config } from "../config/config.ts";
import { type Job, placeOf } from "../domain/job.ts";
import type { Queue } from "../night/queue.ts";
import { oneLine } from "../platform/redact.ts";

export function previewText(config: Config, queue: Queue): string {
  const { issues, target } = config;
  const show = (values: string[]): string => values.join(", ") || "all";
  const lines = [
    `Repo            ${target.repo} (SonarQube: ${target.sonarProject})`,
    `Quality         ${show(issues.softwareQuality)}`,
    `Severity        ${show(issues.severity)}`,
    `Rules           ${show(issues.rules)}`,
    `Tags            ${show(issues.tags)}`,
    `Languages       ${show(issues.languages)}`,
    `Open issues     ${queue.total}`,
    `Skipped by path ${queue.skipped}`,
    `Jobs            ${queue.jobs.length}`,
  ];
  if (queue.read < queue.total) {
    lines.push(
      `WARNING: only ${queue.read} of ${queue.total} issues were read. Narrow the filters.`,
    );
  }
  if (queue.jobs.length > 0) lines.push("", ...jobTable(queue.jobs));
  return lines.join("\n");
}

function jobTable(jobs: Job[]): string[] {
  const rows = [
    ["SEVERITY", "RULE", "ISSUES", "FILES", "JOB"],
    ...jobs.map((job) => [
      job.severity,
      job.rule,
      String(job.issues.length),
      placeOf(job.paths),
      job.id,
    ]),
  ].map((row) => row.map(oneLine));
  const widths = [0, 1, 2, 3, 4].map((i) => Math.max(...rows.map((row) => row[i]?.length ?? 0)));
  return rows.map((row) =>
    row
      .map((cell, i) => cell.padEnd(widths[i] ?? 0))
      .join("  ")
      .trimEnd(),
  );
}
