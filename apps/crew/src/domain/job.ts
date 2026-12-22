import { createHash } from "node:crypto";
import { matchesGlob } from "node:path";
import { isProtected } from "./change-rules.ts";
import { type Issue, ruleName, SEVERITIES, type Severity } from "./issue.ts";

export const MAX_ISSUES_PER_JOB = 10;
export const MAX_FILES_PER_JOB = 5;

/**
 * Sorting and unhandled promises. The right fix differs from file to file, and a wrong one can still
 * pass every test. So these get one file per job, come last, and a person merges them.
 */
const RISKY_RULES = new Set(["S2871", "S9383"]);

export interface Job {
  id: string;
  paths: string[];
  rule: string;
  severity: Severity;
  issues: Issue[];
}

export const isRisky = (rule: string): boolean => RISKY_RULES.has(ruleName(rule));

/** The files of a job in a few words. */
export function placeOf([first = "", ...more]: string[]): string {
  if (more.length === 0) return first;
  return `${first} and ${more.length} more ${more.length === 1 ? "file" : "files"}`;
}

export function skipPaths(issues: Issue[], globs: string[]): { kept: Issue[]; skipped: number } {
  const kept = issues.filter((issue) => !globs.some((glob) => matchesGlob(issue.path, glob)));
  return { kept, skipped: issues.length - kept.length };
}

const rank = (severity: Severity): number => SEVERITIES.indexOf(severity);
const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const worstOf = (issues: Issue[]): Severity =>
  issues.reduce<Severity>(
    (worst, issue) => (rank(issue.severity) < rank(worst) ? issue.severity : worst),
    "INFO",
  );

/**
 * One job is one rule in up to 5 files, with at most 10 issues. All jobs of a rule follow each other,
 * the worst rule first. Issues that are `alone` never share a job with another file.
 */
export function makeJobs(issues: Issue[], alone: (issue: Issue) => boolean = () => false): Job[] {
  const rules = [...Map.groupBy(issues, (issue) => issue.rule)].map(([rule, found]) => ({
    rule,
    risky: isRisky(rule),
    worst: rank(worstOf(found)),
    jobs: jobsOfRule(found, (issue) => isRisky(rule) || isProtected(issue.path) || alone(issue)),
  }));
  return rules
    .sort(
      (a, b) =>
        Number(a.risky) - Number(b.risky) || a.worst - b.worst || compareText(a.rule, b.rule),
    )
    .flatMap(({ jobs }) => jobs);
}

function jobsOfRule(issues: Issue[], alone: (issue: Issue) => boolean): Job[] {
  const { yes = [], no = [] } = Object.groupBy(issues, (issue) => (alone(issue) ? "yes" : "no"));
  return [...pack(no), ...byFile(yes)].map(makeJob);
}

/** Per file at most 10 issues, from top to bottom. */
function byFile(issues: Issue[]): Issue[][] {
  const files = [...Map.groupBy(issues, (issue) => issue.path)];
  return files
    .sort(([a], [b]) => compareText(a, b))
    .flatMap(([, found]) => {
      found.sort((a, b) => (a.line ?? 0) - (b.line ?? 0) || compareText(a.key, b.key));
      const parts: Issue[][] = [];
      for (let start = 0; start < found.length; start += MAX_ISSUES_PER_JOB) {
        parts.push(found.slice(start, start + MAX_ISSUES_PER_JOB));
      }
      return parts;
    });
}

function pack(issues: Issue[]): Issue[][] {
  const batches: { files: number; issues: Issue[] }[] = [];
  for (const file of byFile(issues)) {
    const last = batches.at(-1);
    const fits =
      last &&
      last.files < MAX_FILES_PER_JOB &&
      last.issues.length + file.length <= MAX_ISSUES_PER_JOB;
    if (fits) {
      last.files += 1;
      last.issues.push(...file);
    } else batches.push({ files: 1, issues: [...file] });
  }
  return batches.map((batch) => batch.issues);
}

function makeJob(issues: Issue[]): Job {
  const [first] = issues;
  if (!first) throw new Error("A job needs at least one issue");
  const keys = issues.map((issue) => issue.key).sort(compareText);
  const hash = createHash("sha256").update(keys.join("\n")).digest("hex").slice(0, 8);
  return {
    id: `${ruleName(first.rule)}-${hash}`.toLowerCase().replaceAll(/[^a-z0-9-]/g, "-"),
    paths: [...new Set(issues.map((issue) => issue.path))],
    rule: first.rule,
    severity: worstOf(issues),
    issues,
  };
}
