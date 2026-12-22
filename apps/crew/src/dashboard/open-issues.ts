import type { IssuesAnswer, JobResult, OpenIssues, OpenRule } from "@nocturnal-workers/contract";
import { isRisky, type Job } from "../domain/job.ts";
import { createRedactor } from "../platform/redact.ts";

/** Asks SonarQube. Given from outside, because this folder doesn't talk to other services. */
export type LoadIssues = () => Promise<{
  project: string;
  total: number;
  skipped: number;
  jobs: Job[];
  /** The titles of the rules. */
  names: ReadonlyMap<string, string>;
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

  /** `results` has the crew's latest work by the key of an issue. Never throws. When SonarQube
   * doesn't answer, the last known list stays. */
  async read(results: ReadonlyMap<string, JobResult>): Promise<IssuesAnswer> {
    if (Date.now() - this.asked >= this.keepMs) {
      this.asking ??= this.ask().finally(() => {
        this.asking = null;
      });
    }
    await this.asking;
    const { list, problem } = this;
    if (!list) return { list, problem };
    const rules = list.rules.map((rule) => ({
      ...rule,
      files: rule.files.map((file) => {
        const known = file.issues.map(({ key }) => results.get(key)).find((last) => last);
        return { ...file, last: known ?? null };
      }),
    }));
    return { list: { ...list, rules }, problem };
  }

  private async ask(): Promise<void> {
    try {
      const { project, total, skipped, jobs, names } = await this.load();
      const rules = [...Map.groupBy(jobs, (job) => job.rule).values()].map((of) =>
        ruleOf(of, names),
      );
      this.list = { project, total, skipped, readAt: Date.now(), rules };
      this.problem = null;
    } catch (error) {
      this.problem = createRedactor()((error as Error).message);
    }
    this.asked = Date.now();
  }
}

function ruleOf(jobs: Job[], names: ReadonlyMap<string, string>): OpenRule {
  const [first] = jobs;
  if (!first) throw new Error("A rule needs at least one job");
  const files = Map.groupBy(
    jobs.flatMap((job) => job.issues),
    (issue) => issue.path,
  );
  return {
    key: first.rule,
    name: names.get(first.rule) ?? "",
    severity: first.severity,
    risky: isRisky(first.rule),
    batches: jobs.length,
    files: [...files].map(([path, issues]) => ({
      path,
      issues: issues.map(({ key, line, message }) => ({ key, line, message })),
      last: null,
    })),
  };
}
