import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { plannerPrompt } from "../agents/planner.ts";
import type { Job } from "../domain/job.ts";
import type { JobRecord, NightState } from "../domain/night.ts";
import type { Redact } from "../platform/redact.ts";
import { readJson } from "../storage/files.ts";

interface Decision {
  why: string;
  /** When that night started. */
  at: number;
  issues: string[];
}

interface MemoryDeps {
  /** The night that is going on. The earlier ones are the folders next to it. */
  runDir: string;
  repo: string;
  project: string;
  redact: Redact;
}

/** What the Planner was shown about each job: the issues, and the code around them. By job id. */
function shownIn(prompt: string): Map<string, string> {
  const { jobs } = JSON.parse(prompt) as { jobs: { id: string }[] };
  return new Map(jobs.map((job) => [job.id, JSON.stringify(job)]));
}

const wasLeftAlone = ({ outcome, tries, paths }: JobRecord): boolean =>
  outcome === "needs-you" && tries === 0 && paths?.length === 1;

/**
 * What the Planner decided to leave alone in earlier nights. It counts for as long as the Planner
 * would be shown exactly the same again. A failed fix is not remembered: another try can work.
 */
export class Memory {
  private readonly redact: Redact;
  /** By what the Planner was shown. */
  private readonly decisions = new Map<string, Decision>();

  constructor({ runDir, repo, project, redact }: MemoryDeps) {
    this.redact = redact;
    const root = dirname(runDir);
    const names = existsSync(root) ? readdirSync(root).sort() : [];
    for (const name of names) {
      if (name === basename(runDir)) continue;
      try {
        const state = readJson<NightState>(join(root, name, "state.json"));
        if (state?.repo === repo && state.project === project) this.add(join(root, name), state);
      } catch {
        // A folder that can't be read is a night that isn't remembered. The Planner is asked again.
      }
    }
  }

  /** The newest decision about the same code counts. */
  private add(dir: string, state: NightState): void {
    const shown = new Map<string, string>();
    for (let turn = 1; turn <= state.turn; turn++) {
      const saved = readJson<{ prompt: string }>(join(dir, "turns", String(turn), "turn.json"));
      for (const [id, text] of saved ? shownIn(saved.prompt) : []) shown.set(id, text);
    }
    for (const job of state.jobs) {
      const text = shown.get(job.id);
      if (!text) continue;
      const { why, issues } = job;
      if (wasLeftAlone(job)) this.decisions.set(text, { why, at: state.startedAt, issues });
      else this.decisions.delete(text);
    }
  }

  /** The issues it may know something about. */
  issues(): Set<string> {
    return new Set([...this.decisions.values()].flatMap((decision) => decision.issues));
  }

  /** Why this job was left alone, or null when the Planner has to look at it. */
  recall(job: Job, root: string): string | null {
    // The saved prompt went through the redactor, so this one has to as well.
    const text = shownIn(this.redact(plannerPrompt([job], new Map(), root))).get(job.id);
    const decision = text ? this.decisions.get(text) : undefined;
    if (!decision) return null;
    const day = new Date(decision.at).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
    });
    return `Left alone since the night of ${day}, and the code is still the same. ${decision.why}`;
  }
}
