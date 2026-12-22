import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { OmegaSpend } from "@future-agi/omega-core";

export type Outcome = "closed" | "merged" | "ready" | "fixed" | "needs-you" | "error";

export interface Refusal {
  by: string;
  reason: string;
}

export interface JobRecord {
  id: string;
  path: string;
  rule: string;
  severity: string;
  issues: string[];
  /** Null while the crew works on it. */
  outcome: Outcome | null;
  step: string;
  why: string;
  plan: string;
  /** What the Reviewer said when it approved. */
  review: string;
  tries: number;
  refusals: Refusal[];
  pr: { number: number; url: string } | null;
  mergeSha: string | null;
  omegaUsd: number;
  startedAt: number;
  endedAt: number | null;
}

export interface NightState {
  repo: string;
  project: string;
  /** Works on this computer only: no pull request, no merge. */
  local: boolean;
  startedAt: number;
  stopAt: number;
  endedAt: number | null;
  stopReason: string | null;
  turn: number;
  /** True while a turn has started but not ended. A restart continues it. */
  turnActive: boolean;
  jobs: JobRecord[];
  /** The Tirion session that is running now, to stop it if it outlives a crash. */
  activeSession: string | null;
  tirionRuns: number;
  tirionUsd: number;
  /** Runs whose cost Tirion didn't say. */
  tirionUnknown: number;
  spend: OmegaSpend;
  usdByAgent: Record<string, number>;
  mergingStopped: string | null;
  before: { open: number; gate: string | null };
  after: { open: number; gate: string | null } | null;
  restarts: { lastSeen: string; at: string; step: string }[];
}

/** Saved after every change, in one move, so a crash leaves the old or the new state but never half. */
export class StateFile {
  readonly value: NightState;
  private readonly file: string;

  constructor(file: string, initial?: NightState) {
    this.file = file;
    this.value = initial ?? (JSON.parse(readFileSync(file, "utf8")) as NightState);
    if (initial) {
      if (existsSync(file)) throw new Error(`${file} exists already`);
      this.save();
    }
  }

  save(): void {
    writeFileSync(`${this.file}.tmp`, `${JSON.stringify(this.value, null, 2)}\n`);
    renameSync(`${this.file}.tmp`, this.file);
  }

  update(change: (state: NightState) => void): void {
    change(this.value);
    this.save();
  }
}
