import type { Config } from "../config/config.ts";
import type { LoadIssues } from "../dashboard/open-issues.ts";
import { loadQueue } from "../night/queue.ts";
import { sonarClient } from "./credentials.ts";

/** What the crew would work on, for the dashboard. The settings are read again each time. */
export function openIssues(settings: () => Config): LoadIssues {
  // The title of a rule doesn't change, so it is asked for once.
  const names = new Map<string, string>();
  return async () => {
    const config = settings();
    const sonar = sonarClient();
    const project = config.target.sonarProject;
    const { total, skipped, jobs } = await loadQueue(config, sonar);
    const unknown = jobs.map((job) => job.rule).filter((rule) => !names.has(rule));
    if (unknown.length > 0) {
      // Without a title the page shows the message of an issue, so this may fail.
      const rules = await sonar.rules(project, unknown).catch(() => new Map());
      for (const [key, rule] of rules) names.set(key, rule.name);
    }
    return { project, total, skipped, jobs, names };
  };
}
