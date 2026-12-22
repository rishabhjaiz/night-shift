import { join } from "node:path";
import type { TraceSink } from "@future-agi/omega-core";
import type { Models } from "../agents/models.ts";
import type { Config } from "../config/config.ts";
import type { Rule } from "../domain/issue.ts";
import type { Job } from "../domain/job.ts";
import type { JobRecord } from "../domain/night.ts";
import type { Plan } from "../domain/plan.ts";
import type { Sandbox } from "../integrations/docker.ts";
import type { CodeBase } from "../integrations/git.ts";
import type { GitHub } from "../integrations/github.ts";
import type { SonarClient } from "../integrations/sonar.ts";
import type { Tirion } from "../integrations/tirion.ts";
import type { Redact } from "../platform/redact.ts";
import type { SafeFiles } from "../storage/files.ts";
import type { StateFile } from "../storage/state-file.ts";
import type { GateTimes } from "./gate.ts";
import type { Stage } from "./workflow.ts";

export type Note = (
  agent: string,
  type: string,
  message: string,
  job?: Pick<Job, "id" | "paths" | "rule">,
  data?: unknown,
) => void;

export interface JobDeps {
  config: Config;
  sonar: SonarClient;
  /** Null when nothing may leave this computer. */
  github: GitHub | null;
  models: Models;
  tirion: Tirion;
  code: CodeBase;
  sandbox: Sandbox;
  state: StateFile;
  files: SafeFiles;
  redact: Redact;
  note: Note;
  trace: TraceSink;
  candidates: Job[];
  rules: Map<string, Rule>;
  runDir: string;
  /** Part of every branch name, so two nights never share one. */
  runName: string;
  gateTimes: GateTimes;
  /** True when this turn goes on after a crash or an error. */
  continued: boolean;
}

/** A stage that went well. */
export const pass = (number: number): Stage => ({
  number,
  ok: true,
  retry: true,
  by: "",
  problem: "",
});

/** What every part of the work on one turn shares: its jobs, its folders and its record. */
export class JobContext {
  readonly deps: JobDeps;

  constructor(deps: JobDeps) {
    this.deps = deps;
  }

  job(plan: Plan): Job {
    const job = this.deps.candidates.find((item) => item.id === plan.job);
    if (!job) throw new Error(`Unknown job ${plan.job}`);
    return job;
  }

  places(job: Job, number: number) {
    const dir = join(this.deps.runDir, "jobs", job.id);
    const tryDir = join(dir, `try-${number}`);
    return {
      copy: join(dir, "copy"),
      tryDir,
      filesDir: join(tryDir, "files"),
      diffFile: join(tryDir, "change.diff"),
    };
  }

  /** Changes the saved record of the job that is being worked on. */
  record(change: (record: JobRecord) => void): void {
    this.deps.state.update(({ jobs }) => {
      const record = jobs.findLast((job) => job.outcome === null);
      if (record) change(record);
    });
  }
}
