import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { MAX_CANDIDATES, plannerPrompt } from "../agents/planner.ts";
import type { Config } from "../config/config.ts";
import { isProtected } from "../domain/change-rules.ts";
import type { Rule } from "../domain/issue.ts";
import type { Job } from "../domain/job.ts";
import { newRecord } from "../domain/night.ts";
import type { GitHub } from "../integrations/github.ts";
import type { SonarClient } from "../integrations/sonar.ts";
import { readTargetFile, type SafeFiles } from "../storage/files.ts";
import type { StateFile } from "../storage/state-file.ts";
import type { Note } from "./job-context.ts";
import { loadQueue } from "./queue.ts";
import type { Target } from "./target.ts";

/** What a turn needs to go on after a crash. */
export interface Turn {
  prompt: string;
  jobs: Job[];
  rules: [string, Rule][];
}

interface TurnsDeps {
  config: Config;
  sonar: SonarClient;
  github: GitHub | null;
  target: Target;
  state: StateFile;
  files: SafeFiles;
  note: Note;
  runDir: string;
}

/** Decides what the Planner gets to choose from. */
export class Turns {
  private readonly deps: TurnsDeps;

  constructor(deps: TurnsDeps) {
    this.deps = deps;
  }

  /** Reads SonarQube again and saves the best jobs for the Planner. False when none is left. */
  async next(): Promise<boolean> {
    const { config, sonar, github, state, files } = this.deps;
    const { jobs: records } = state.value;
    const { dir: root } = await this.deps.target.newest();

    const done = new Set(records.flatMap((job) => job.issues));
    const queue = await loadQueue(config, sonar, done);
    const branches = github ? await github.openBranches() : [];
    const jobs = queue.jobs.filter((job) => {
      let why = "";
      if (isProtected(job.path)) why = "The crew may not change this file";
      else if (readTargetFile(root, job.path) === null)
        why = "This file is not in the code any more";
      else if (branches.some((name) => name.startsWith(`debt-crew/${job.id}-`))) {
        why = "A pull request for this is open already";
      }
      if (why) this.setAside(job, why);
      return why === "";
    });
    if (jobs.length === 0) return false;

    const candidates = jobs.slice(0, MAX_CANDIDATES);
    const names = candidates.map((job) => job.rule);
    const rules = await sonar.rules(config.target.sonarProject, names);
    const turn = state.value.turn + 1;
    const dir = join(this.deps.runDir, "turns", String(turn));
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    const saved: Turn = {
      prompt: plannerPrompt(candidates, rules, root),
      jobs: candidates,
      rules: [...rules],
    };
    files.json(join(dir, "turn.json"), saved);
    state.update((s) => {
      s.turn = turn;
      s.turnActive = true;
    });
    return true;
  }

  private setAside(job: Job, why: string): void {
    this.deps.note("crew", "needs-you", why, job);
    this.deps.state.update(({ jobs }) => {
      jobs.push(newRecord(job, { outcome: "needs-you", why, endedAt: Date.now() }));
    });
  }
}
