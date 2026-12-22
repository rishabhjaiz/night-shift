import type { Config } from "../config/config.ts";
import type { Issue } from "../domain/issue.ts";
import { type Job, makeJobs, skipPaths } from "../domain/job.ts";
import type { SonarClient } from "../integrations/sonar.ts";

export interface Queue {
  jobs: Job[];
  total: number;
  read: number;
  skipped: number;
}

/** Leaves out the `done` issues. Those that are `alone` never share a job with another file. */
export async function loadQueue(
  config: Config,
  sonar: SonarClient,
  { done, alone }: { done?: ReadonlySet<string>; alone?: (issue: Issue) => boolean } = {},
): Promise<Queue> {
  const { issues, total } = await sonar.openIssues(config);
  const { kept, skipped } = skipPaths(issues, config.issues.skipPaths);
  const open = kept.filter((issue) => !done?.has(issue.key));
  return { jobs: makeJobs(open, alone), total, read: issues.length, skipped };
}
