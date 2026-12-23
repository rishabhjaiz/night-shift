import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { MAX_CANDIDATES, plannerPrompt } from "../agents/planner.ts";
import type { Config } from "../config/config.ts";
import { isProtected } from "../domain/change-rules.ts";
import type { Issue, Rule } from "../domain/issue.ts";
import type { Job } from "../domain/job.ts";
import { HAS_PR, type JobRecord, newRecord, type Outcome } from "../domain/night.ts";
import type { GitHub } from "../integrations/github.ts";
import type { SonarClient } from "../integrations/sonar.ts";
import { issueLink } from "../reporting/pull-request.ts";
import { readTargetFile, type SafeFiles } from "../storage/files.ts";
import type { StateFile } from "../storage/state-file.ts";
import type { Note } from "./job-context.ts";
import type { Memory } from "./memory.ts";
import { BRANCHES } from "./publisher.ts";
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
  memory: Memory;
  runDir: string;
}

const MAX_FAILURES = 3;

function keepsFailing(rule: string, records: JobRecord[]): boolean {
  const tried = records.filter((job) => job.rule === rule && job.tries > 0);
  const failed = tried.filter((job) => job.outcome === "needs-you").length;
  return failed >= MAX_FAILURES && failed > tried.length / 2;
}

/** Decides what the Planner gets to choose from. */
export class Turns {
  private readonly deps: TurnsDeps;

  constructor(deps: TurnsDeps) {
    this.deps = deps;
  }

  /** Reads SonarQube again and saves the best jobs for the Planner. False when none is left. */
  async next(): Promise<boolean> {
    const { config, sonar, github, state, files, memory } = this.deps;
    const { jobs: records } = state.value;
    const { dir: root } = await this.deps.target.newest();

    const keysOf = (jobs: JobRecord[]) => new Set(jobs.flatMap((job) => job.issues));
    const done = keysOf(records.filter((job) => job.outcome !== "split"));
    const split = keysOf(records.filter((job) => job.outcome === "split"));
    const mine = new Set(records.map((job) => job.pr?.number));
    const waiting = (github ? await github.openPrs() : [])
      .filter((pr) => pr.branch.startsWith(BRANCHES) && !mine.has(pr.number))
      .map((pr) => pr.body)
      .join("\n");
    const isWaiting = ({ key }: Issue) =>
      waiting.includes(`${issueLink(config.target.sonarProject, key)})`);
    const isGone = ({ path }: Issue) => readTargetFile(root, path) === null;
    const known = memory.issues();
    const queue = await loadQueue(config, sonar, {
      done,
      alone: (issue) =>
        split.has(issue.key) || known.has(issue.key) || isWaiting(issue) || isGone(issue),
    });
    const jobs = queue.jobs.filter((job) => {
      if (job.paths.some(isProtected)) {
        return this.setAside(job, "needs-you", "The crew may not change this file");
      }
      if (job.issues.some(isGone)) {
        return this.setAside(job, "needs-you", "This file is not in the code any more");
      }
      if (job.issues.some(isWaiting)) return this.setAside(job, "has-pr", HAS_PR);
      const before = known.has(job.issues[0]?.key ?? "") ? memory.recall(job, root) : null;
      return before === null || this.setAside(job, "left-alone", before);
    });
    // One rule at a time. A rule that keeps failing has to wait until the others are done.
    const hopeful = jobs.filter((job) => !keepsFailing(job.rule, records));
    const [next] = hopeful.length > 0 ? hopeful : jobs;
    if (!next) return false;

    const candidates = jobs.filter((job) => job.rule === next.rule).slice(0, MAX_CANDIDATES);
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

  /** Always false: the Planner doesn't get this job. */
  private setAside(job: Job, outcome: Outcome, why: string): false {
    this.deps.note("crew", outcome, why, job);
    this.deps.state.update(({ jobs }) => {
      jobs.push(newRecord(job, { outcome, why, endedAt: Date.now() }));
    });
    return false;
  }
}
