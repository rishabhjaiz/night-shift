import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { taskText } from "../agents/brief.ts";
import { ruleName } from "../domain/issue.ts";
import { type Job, placeOf } from "../domain/job.ts";
import type { Plan } from "../domain/plan.ts";
import type { TirionRun } from "../integrations/tirion.ts";
import { readSteps, stepsToMarkdown } from "../integrations/tirion-reasoning.ts";
import { type JobContext, pass } from "./job-context.ts";
import type { Stage } from "./workflow.ts";

class LimitReached extends Error {}

/** Lets Tirion do one try, within the limits, and saves how it got there. */
export class TirionWorker {
  private readonly context: JobContext;

  constructor(context: JobContext) {
    this.context = context;
  }

  async fix(plan: Plan, number: number, feedback: string): Promise<Stage> {
    const { code, files, rules } = this.context.deps;
    const job = this.context.job(plan);
    const { copy, tryDir } = this.context.places(job, number);
    await mkdir(tryDir, { recursive: true });
    if (number === 1) await code.makeCopy(copy);
    else if (this.context.deps.continued) await this.restoreCopy(job, number, copy);
    this.context.record((record) => {
      record.step = "tirion";
      record.tries = number;
    });
    const taskFile = join(tryDir, "task.md");
    files.text(taskFile, taskText(job, plan, rules.get(job.rule), feedback));
    try {
      const run = await this.askTirion(job, number, { taskFile, copy, dir: tryDir });
      return { ...pass(number), ok: run.ok, by: "tirion", problem: run.problem };
    } catch (error) {
      if (!(error instanceof LimitReached)) throw error;
      return { number, ok: false, retry: false, by: "limit", problem: error.message };
    }
  }

  /** A crash in the middle of a try leaves half an edit. So start from the end of the try before it. */
  private async restoreCopy(job: Job, number: number, copy: string): Promise<void> {
    await this.context.deps.code.makeCopy(copy);
    for (let earlier = number - 1; earlier > 0; earlier--) {
      const { diffFile } = this.context.places(job, earlier);
      if (!existsSync(diffFile)) continue;
      if (readFileSync(diffFile, "utf8")) await this.context.deps.code.applyDiff(copy, diffFile);
      return;
    }
  }

  private async askTirion(
    job: Job,
    number: number,
    task: { taskFile: string; copy: string; dir: string },
  ): Promise<TirionRun> {
    const { config, state, note } = this.context.deps;
    const started = Date.now();
    const run = await this.context.deps.tirion({
      ...task,
      beforeStart: (sessionId) => {
        const limit = config.budget.tirionRuns;
        if (state.value.tirionRuns >= limit) {
          throw new LimitReached(`The limit of ${limit} Tirion runs is reached`);
        }
        state.update((s) => {
          s.tirionRuns += 1;
          s.activeSession = sessionId;
        });
        const data = { try: number, session: sessionId, tirionRuns: state.value.tirionRuns };
        note("tirion", "start", `try ${number} started`, job, data);
      },
      neverStarted: () => {
        state.update((s) => {
          s.tirionRuns -= 1;
          s.activeSession = null;
        });
        note("tirion", "waiting", "could not reach its model, trying again later", job);
      },
    });
    const reasoning = this.saveReasoning(job, number, run, task.dir);
    state.update((s) => {
      s.activeSession = null;
      const usd = run.usage?.estimatedUsd ?? null;
      if (usd === null) s.tirionUnknown += 1;
      else s.tirionUsd += usd;
    });
    const seconds = Math.round((Date.now() - started) / 1000);
    const message = run.ok
      ? `try ${number} finished in ${seconds}s`
      : `try ${number} failed: ${run.problem}`;
    const { usage, decision } = run;
    const data = { try: number, seconds, usage, decision, reasoning };
    note("tirion", run.ok ? "change" : "failed", message, job, data);
    return run;
  }

  /** Losing the reasoning is a pity, but never a reason to lose the fix. */
  private saveReasoning(job: Job, number: number, run: TirionRun, dir: string): string {
    const { files, note, redact } = this.context.deps;
    files.json(join(dir, "decision.json"), run.decision ?? { missing: true });
    try {
      if (run.session === null) throw new Error("Tirion's session could not be exported");
      const steps = readSteps(run.session, redact);
      files.json(join(dir, "reasoning.json"), steps);
      const title = `How Tirion worked on ${placeOf(job.paths)}, ${ruleName(job.rule)}, try ${number}`;
      files.text(join(dir, "reasoning.md"), stepsToMarkdown(title, steps));
      return `${steps.length} steps`;
    } catch (error) {
      note("crew", "warning", `Reasoning is missing: ${(error as Error).message}`, job);
      return "missing";
    }
  }
}
