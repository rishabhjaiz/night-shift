import type { Config } from "../config/config.ts";
import { type Job, makeJobs, skipPaths } from "../domain/job.ts";
import type { SonarClient } from "../integrations/sonar.ts";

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
