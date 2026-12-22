import type { IssuesAnswer, JobResult, OpenIssues } from "@debt-crew/contract";
import type { Job } from "../domain/job.ts";
import { createRedactor } from "../platform/redact.ts";

/** Asks SonarQube. Given from outside, because this folder doesn't talk to other services. */
export type LoadIssues = () => Promise<{
  project: string;
  total: number;
  skipped: number;
  jobs: Job[];
}>;

const KEEP_MS = 60_000;

/** The open issues, asked for at most once a minute, however many pages are open. */
export class IssueBoard {
  private readonly load: LoadIssues;
  private readonly keepMs: number;
  private list: OpenIssues | null = null;
  private problem: string | null = null;
  private asked = Number.NEGATIVE_INFINITY;
  private asking: Promise<void> | null = null;

  constructor(load: LoadIssues, keepMs = KEEP_MS) {
    this.load = load;
    this.keepMs = keepMs;
  }

  /** Never throws. When SonarQube doesn't answer, the last known list stays. */
  async read(results: ReadonlyMap<string, JobResult>): Promise<IssuesAnswer> {
    if (Date.now() - this.asked >= this.keepMs) {
      this.asking ??= this.ask().finally(() => {
        this.asking = null;
      });
    }
    await this.asking;
    const { list, problem } = this;
    if (!list) return { list, problem };
    const jobs = list.jobs.map((job) => ({ ...job, last: results.get(job.id) ?? null }));
    return { list: { ...list, jobs }, problem };
  }

  private async ask(): Promise<void> {
    try {
      const { project, total, skipped, jobs } = await this.load();
      this.list = {
        ...{ project, total, skipped, readAt: Date.now() },
        jobs: jobs.map(({ id, path, rule, severity, issues }) => ({
          ...{ id, path, rule, severity, last: null },
          issues: issues.map(({ key, line, message }) => ({ key, line, message })),
        })),
      };
      this.problem = null;
    } catch (error) {
      this.problem = createRedactor()((error as Error).message);
    }
    this.asked = Date.now();
  }
}
