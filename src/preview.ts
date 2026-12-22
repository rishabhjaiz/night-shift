import type { Config } from "./config.ts";
import { type Job, makeJobs, skipPaths } from "./jobs.ts";
import { oneLine } from "./redact.ts";
import type { SonarClient } from "./sonar.ts";

export interface Queue {
  jobs: Job[];
  total: number;
  read: number;
  skipped: number;
}

/** `done` holds the keys of issues that were handled already. */
export async function loadQueue(
  config: Config,
  sonar: SonarClient,
  done: ReadonlySet<string> = new Set(),
): Promise<Queue> {
  const { issues, total } = await sonar.openIssues(config);
  const { kept, skipped } = skipPaths(issues, config.issues.skipPaths);
  const open = kept.filter((issue) => !done.has(issue.key));
  return { jobs: makeJobs(open), total, read: issues.length, skipped };
}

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
    ["SEVERITY", "RULE", "ISSUES", "FILE", "JOB"],
    ...jobs.map((job) => [job.severity, job.rule, String(job.issues.length), job.path, job.id]),
  ].map((row) => row.map(oneLine));
  const widths = [0, 1, 2, 3, 4].map((i) => Math.max(...rows.map((row) => row[i]?.length ?? 0)));
  return rows.map((row) =>
    row
      .map((cell, i) => cell.padEnd(widths[i] ?? 0))
      .join("  ")
      .trimEnd(),
  );
}
