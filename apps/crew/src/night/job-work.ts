import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { reviewPrompt } from "../agents/reviewer.ts";
import { filesText } from "../agents/settings.ts";
import { askSkeptic } from "../agents/skeptic.ts";
import { changeProblems } from "../domain/change-rules.ts";
import { isRisky, type Job } from "../domain/job.ts";
import { newRecord } from "../domain/night.ts";
import type { Plan } from "../domain/plan.ts";
import { readTargetFile } from "../storage/files.ts";
import { waitForGate } from "./gate.ts";
import { JobContext, type JobDeps, pass } from "./job-context.ts";
import { Merger } from "./merger.ts";
import { Publisher } from "./publisher.ts";
import { TirionWorker } from "./tirion-worker.ts";
import type { Ending, JobSteps, Pr, Stage, Verdict } from "./workflow.ts";

/** Everything the workflow's steps do for one job. A step may run twice, so each looks first at what exists. */
export class JobWork implements JobSteps {
  private readonly context: JobContext;
  private readonly tirion: TirionWorker;
  private readonly publisher: Publisher;

  constructor(deps: JobDeps) {
    this.context = new JobContext(deps);
    this.tirion = new TirionWorker(this.context);
    this.publisher = new Publisher(this.context);
  }

  planned(plan: Plan): void {
    const job = this.context.job(plan);
    const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);
    this.context.deps.state.update(({ jobs, usdByAgent }) => {
      if (jobs.at(-1)?.id === job.id) return;
      // The Planner was paid before the job was known.
      const planning = sum(Object.values(usdByAgent)) - sum(jobs.map((item) => item.omegaUsd));
      const { why, change } = plan;
      jobs.push(newRecord(job, { step: "planned", why, plan: change, omegaUsd: planning }));
    });
    const what = plan.action === "fix" ? "picked" : "left alone";
    this.context.deps.note("planner", "plan", `${what}: ${plan.why}`, job, plan);
  }

  fix(plan: Plan, number: number, feedback: string): Promise<Stage> {
    return this.tirion.fix(plan, number, feedback);
  }

  async check(plan: Plan, number: number): Promise<Stage & { prompt: string }> {
    const { code, note } = this.context.deps;
    const job = this.context.job(plan);
    const { copy, filesDir, diffFile } = this.context.places(job, number);
    this.context.record((record) => {
      record.step = "checks";
    });
    const change = await code.readChange(copy, filesDir);
    await writeFile(diffFile, change.diff);
    const problems = changeProblems(change, job.paths);
    if (problems.length === 0) problems.push(...(await this.testAndLint(filesDir)));
    const ok = problems.length === 0;
    if (ok) note("checks", "checks", "tests, lint and limits passed", job, { try: number });
    return {
      ...pass(number),
      ok,
      by: "checks",
      problem: problems.join("\n"),
      prompt: ok ? reviewPrompt(job, plan, change.diff, this.changedFiles(job, filesDir)) : "",
    };
  }

  private async testAndLint(filesDir: string): Promise<string[]> {
    const { test, lint } = this.context.deps.config.target;
    for (const command of [lint, test]) {
      const result = await this.context.deps.sandbox.test(command, filesDir);
      if (!result.ok) return [`"${command}" failed:\n${result.output}`];
    }
    return [];
  }

  private changedFiles(job: Job, filesDir: string): string {
    return filesText(
      job.paths.map((path) => ({ path, content: readTargetFile(filesDir, path) ?? "" })),
    );
  }

  approved(plan: Plan, reason: string): void {
    this.context.record((record) => {
      record.step = "skeptic";
      record.review = reason;
    });
    this.context.deps.note("reviewer", "approved", `approved: ${reason}`, this.context.job(plan));
  }

  async skeptic(plan: Plan, number: number): Promise<Stage> {
    const { models, trace, note } = this.context.deps;
    const job = this.context.job(plan);
    const { diffFile, filesDir } = this.context.places(job, number);
    const input = {
      job,
      plan,
      diff: readFileSync(diffFile, "utf8"),
      after: this.changedFiles(job, filesDir),
    };
    const broken = await askSkeptic(models.strong, input, trace);
    if (broken === null) note("skeptic", "approved", "found no case that breaks it", job);
    return { ...pass(number), ok: broken === null, by: "skeptic", problem: broken ?? "" };
  }

  publish(plan: Plan, number: number): Promise<Pr | null> {
    return this.publisher.publish(plan, number);
  }

  async waitForGate(plan: Plan, number: number, pr: Pr | null): Promise<Stage> {
    const { github, sonar, config, note } = this.context.deps;
    if (!github || !pr) return pass(number);
    const job = this.context.job(plan);
    this.context.record((record) => {
      record.step = "waiting for CI and SonarQube";
    });
    const project = config.target.sonarProject;
    const report = await waitForGate(github, sonar, project, pr, this.context.deps.gateTimes);
    if (report.ok) note("sonar", "gate", "CI passed, quality gate passed", job, pr);
    const { ok, retry, by, problems } = report;
    return { number, ok, retry, by, problem: problems.join("\n") };
  }

  refused(plan: Plan, stage: Stage): void {
    const reason = this.context.deps.redact(stage.problem);
    this.context.record((record) => {
      record.refusals.push({ by: stage.by, reason });
    });
    const data = { try: stage.number, by: stage.by, problem: stage.problem };
    this.context.deps.note(
      stage.by,
      "refused",
      `refused: ${reason.slice(0, 400)}`,
      this.context.job(plan),
      data,
    );
  }

  /** One bad file must not keep the others from being fixed, so a job with several is split. */
  private async giveUp(job: Job, why: string, tries: number, pr: Pr | null): Promise<Ending> {
    if (job.paths.length === 1) return { outcome: "needs-you", why, tries };
    if (pr) await this.context.deps.github?.closePr(pr.number);
    return { outcome: "split", why: `Each file is tried alone. ${why}`, tries };
  }

  async finish(plan: Plan | null, verdict: Verdict | null, pr: Pr | null): Promise<Ending> {
    const tries = verdict?.tries ?? 0;
    if (!plan) throw new Error("The Planner gave no usable answer");
    const job = this.context.job(plan);
    if (plan.action === "leave") return this.giveUp(job, plan.why, tries, pr);
    if (!verdict?.passed) {
      const why = `Not fixed after ${tries} ${tries === 1 ? "try" : "tries"}. ${verdict?.feedback ?? ""}`;
      return this.giveUp(job, why, tries, pr);
    }
    const { github, config, state, ...deps } = this.context.deps;
    if (!github || !pr) return { outcome: "fixed", why: plan.why, tries };
    if (config.merge === "never" || state.value.mergingStopped !== null) {
      return { outcome: "ready", why: plan.why, tries };
    }
    if (isRisky(job.rule)) {
      const why = `${plan.why} The crew never merges fixes for this rule, because the tests can't tell a wrong one.`;
      return { outcome: "ready", why, tries };
    }
    const merger = new Merger({ ...deps, github, config, state });
    return { ...(await merger.merge(job, plan, pr)), tries };
  }
}
