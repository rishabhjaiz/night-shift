import type { Config } from "../config/config.ts";
import type { LoadIssues } from "../dashboard/open-issues.ts";
import { loadQueue } from "../night/queue.ts";
import { sonarClient } from "./credentials.ts";

/** What the crew would work on, for the dashboard. The settings are read again each time. */
export const openIssues =
  (settings: () => Config): LoadIssues =>
  async () => {
    const config = settings();
    const { total, skipped, jobs } = await loadQueue(config, sonarClient());
    return { project: config.target.sonarProject, total, skipped, jobs };
  };
