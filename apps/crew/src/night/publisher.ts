import { readFileSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import type { Decision, Plan } from "../domain/plan.ts";
import type { NewFile } from "../integrations/github.ts";
import { prBody, prTitle } from "../reporting/pull-request.ts";
import { readJson } from "../storage/files.ts";
import type { JobContext } from "./job-context.ts";
import type { Pr } from "./workflow.ts";

/** What every branch of the crew starts with. */
export const BRANCHES = "nocturnal-workers/";

/** Turns a checked change into a draft pull request. */
export class Publisher {
  private readonly context: JobContext;

  constructor(context: JobContext) {
    this.context = context;
  }

  async publish(plan: Plan, number: number): Promise<Pr | null> {
    const { github, config, state, code, files, redact, note } = this.context.deps;
    if (!github) return null;
    const job = this.context.job(plan);
    const { tryDir, filesDir } = this.context.places(job, number);
    const saved = join(tryDir, "pr.json");
    const before = readJson<Pr>(saved);
    if (before) return before;

    this.context.record((record) => {
      record.step = "pull request";
    });
    const branch = `${BRANCHES}${job.id}-${this.context.deps.runName}`;
    const title = redact(prTitle(job));
    const review = state.value.jobs.at(-1)?.review ?? "";
    const decision = readJson<Decision>(join(tryDir, "decision.json"));
    const body = redact(
      prBody({
        job,
        plan,
        decision: decision?.changed ? decision : null,
        review,
        project: config.target.sonarProject,
      }),
    );
    const message = `${title}\n\nMade by Nocturnal Workers. Tirion wrote the change.`;
    const sha = await github.commit(code.commit, await newFiles(filesDir), message);
    await github.setBranch(branch, sha);
    const existing = await github.findPr(branch);
    if (existing) await github.updateBody(existing.number, body);
    const base = (await github.info()).defaultBranch;
    const pr = existing ?? (await github.openDraft({ branch, base, title, body }));
    const result = { number: pr.number, url: pr.url, sha };
    files.json(saved, result);
    this.context.record((record) => {
      record.pr = { number: pr.number, url: pr.url };
    });
    const what = existing ? "updated" : "opened";
    note("crew", "pr", `${what} draft pull request ${pr.number}`, job, result);
    return result;
  }
}

async function newFiles(dir: string): Promise<NewFile[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const file = join(entry.parentPath, entry.name);
        const executable = ((await stat(file)).mode & 0o100) !== 0;
        const mode = executable ? "100755" : "100644";
        return { path: relative(dir, file), mode, content: readFileSync(file) };
      }),
  );
}
