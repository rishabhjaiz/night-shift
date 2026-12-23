import type { Config } from "../config/config.ts";
import type { Job } from "../domain/job.ts";
import type { GitHub, OpenPr } from "../integrations/github.ts";
import type { SonarClient } from "../integrations/sonar.ts";
import { issueLink } from "../reporting/pull-request.ts";
import { BRANCHES } from "./publisher.ts";
import { loadQueue } from "./queue.ts";

/** Those that the crew opened, in any night. */
export const crewPrs = async (github: GitHub): Promise<OpenPr[]> =>
  (await github.openPrs()).filter((pr) => pr.branch.startsWith(BRANCHES));

/** Whether one of these pull requests takes care of an issue. */
export function isInPr(prs: OpenPr[], project: string): (issue: { key: string }) => boolean {
  const bodies = prs.map((pr) => pr.body).join("\n");
  return ({ key }) => bodies.includes(`${issueLink(project, key)})`);
}

export interface Work {
  /** What a night would start with. */
  jobs: Job[];
  /** Open issues that match the filters. */
  total: number;
  read: number;
  skipped: number;
  /** Issues with an open pull request. Null when GitHub could not be asked. */
  inPr: number | null;
  /** Issues that the last night left alone. */
  alone: number;
}

export async function findWork(
  config: Config,
  sonar: SonarClient,
  prs: OpenPr[] | null,
  known: ReadonlySet<string> = new Set(),
): Promise<Work> {
  const taken = isInPr(prs ?? [], config.target.sonarProject);
  const queue = await loadQueue(config, sonar, {
    alone: (issue) => taken(issue) || known.has(issue.key),
  });
  const free = queue.jobs.filter((job) => !job.issues.some(taken));
  const jobs = free.filter((job) => !job.issues.every(({ key }) => known.has(key)));
  const issues = (all: Job[]) => all.reduce((sum, job) => sum + job.issues.length, 0);
  return {
    ...queue,
    jobs,
    inPr: prs && issues(queue.jobs) - issues(free),
    alone: issues(free) - issues(jobs),
  };
}
