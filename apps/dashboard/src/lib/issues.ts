import type { OpenJob } from "@debt-crew/contract";

const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "INFO"];

export const issueCount = (jobs: OpenJob[]): number =>
  jobs.reduce((sum, { issues }) => sum + issues.length, 0);

export function splitPath(path: string): { folder: string; file: string } {
  const end = path.lastIndexOf("/");
  return { folder: path.slice(0, Math.max(0, end)), file: path.slice(end + 1) };
}

export const shortRule = (rule: string): string => rule.slice(rule.indexOf(":") + 1);

/** What is wrong, in SonarQube's words, without the web address some rules put behind them. */
export const problemOf = ({ issues, rule }: OpenJob): string =>
  issues[0]?.message.replace(/ ?\(https?:[^)]*\)/, "") ?? shortRule(rule);

export interface Filter {
  text: string;
  /** Null for all of them. */
  severity: string | null;
}

/** Jobs of that severity with every word somewhere in their file, rule or messages. */
export function findJobs(jobs: OpenJob[], { text, severity }: Filter): OpenJob[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return jobs.filter((job) => {
    if (severity !== null && job.severity !== severity) return false;
    const { path, rule, issues } = job;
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
