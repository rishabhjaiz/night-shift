import { createHash } from "node:crypto";
import { matchesGlob } from "node:path";
import { SEVERITIES, type Severity } from "./config.ts";
import type { Issue } from "./sonar.ts";

export const MAX_ISSUES_PER_JOB = 10;

export interface Job {
  id: string;
  path: string;
  rule: string;
  severity: Severity;
  issues: Issue[];
}

export function skipPaths(issues: Issue[], globs: string[]): { kept: Issue[]; skipped: number } {
  const kept = issues.filter((issue) => !globs.some((glob) => matchesGlob(issue.path, glob)));
  return { kept, skipped: issues.length - kept.length };
}

const rank = (severity: Severity): number => SEVERITIES.indexOf(severity);
const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** One job is one file and one rule, with at most 10 issues. The worst severity comes first. */
export function makeJobs(issues: Issue[]): Job[] {
  const groups = Map.groupBy(issues, (issue) => `${issue.path}\n${issue.rule}`);
  const jobs: Job[] = [];
  for (const group of groups.values()) {
    group.sort((a, b) => (a.line ?? 0) - (b.line ?? 0) || compareText(a.key, b.key));
    for (let start = 0; start < group.length; start += MAX_ISSUES_PER_JOB) {
      jobs.push(makeJob(group.slice(start, start + MAX_ISSUES_PER_JOB)));
    }
  }
  return jobs.sort(
    (a, b) =>
      rank(a.severity) - rank(b.severity) ||
      compareText(a.path, b.path) ||
      compareText(a.rule, b.rule) ||
      (a.issues[0]?.line ?? 0) - (b.issues[0]?.line ?? 0),
  );
}

function makeJob(issues: Issue[]): Job {
  const [first] = issues;
  if (!first) throw new Error("A job needs at least one issue");
  const keys = issues.map((issue) => issue.key).sort(compareText);
  const hash = createHash("sha256").update(keys.join("\n")).digest("hex").slice(0, 8);
  const ruleName = first.rule.slice(first.rule.indexOf(":") + 1);
  return {
    id: `${ruleName}-${hash}`.toLowerCase().replaceAll(/[^a-z0-9-]/g, "-"),
    path: first.path,
    rule: first.rule,
    severity: issues.reduce<Severity>(
      (worst, issue) => (rank(issue.severity) < rank(worst) ? issue.severity : worst),
      "INFO",
    ),
    issues,
  };
}
