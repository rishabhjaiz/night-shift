import type { OpenJob } from "@debt-crew/contract";

const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "INFO"];

const issueCount = (jobs: OpenJob[]): number =>
  jobs.reduce((sum, { issues }) => sum + issues.length, 0);

export function splitPath(path: string): { folder: string; file: string } {
  const end = path.lastIndexOf("/");
  return { folder: path.slice(0, Math.max(0, end)), file: path.slice(end + 1) };
}

export const shortRule = (rule: string): string => rule.slice(rule.indexOf(":") + 1);

/** Jobs that have every word somewhere in their file, rule or messages. */
export function findJobs(jobs: OpenJob[], text: string): OpenJob[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return jobs.filter(({ path, rule, issues }) => {
    const all = [path, rule, ...issues.map(({ message }) => message)].join("\n").toLowerCase();
    return words.every((word) => all.includes(word));
  });
}

export interface Group {
  severity: string;
  issues: number;
  jobs: OpenJob[];
}

/** The worst first. Only severities that occur. */
export function bySeverity(jobs: OpenJob[]): Group[] {
  const groups = Map.groupBy(jobs, ({ severity }) => severity);
  return SEVERITIES.flatMap((severity) => {
    const found = groups.get(severity);
    return found ? [{ severity, issues: issueCount(found), jobs: found }] : [];
  });
}

/** The rules with the most issues, each with one of its messages, since a rule's name says little. */
export function commonRules(jobs: OpenJob[], most: number) {
  return [...Map.groupBy(jobs, ({ rule }) => rule)]
    .map(([rule, found]) => ({
      rule,
      issues: issueCount(found),
      example: found[0]?.issues[0]?.message ?? "",
    }))
    .sort((a, b) => b.issues - a.issues || (a.rule < b.rule ? -1 : 1))
    .slice(0, most);
}
