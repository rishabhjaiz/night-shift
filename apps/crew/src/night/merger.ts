import { setTimeout as sleep } from "node:timers/promises";
import type { Config } from "../config/config.ts";
import type { Job } from "../domain/job.ts";
import type { Plan } from "../domain/plan.ts";
import { type GitHub, GitHubError } from "../integrations/github.ts";
import type { SonarClient } from "../integrations/sonar.ts";
import type { StateFile } from "../storage/state-file.ts";
import type { GateTimes } from "./gate.ts";
import type { Note } from "./job-context.ts";
import type { Ending, Pr } from "./workflow.ts";

export interface MergerDeps {
  config: Config;
  sonar: SonarClient;
  github: GitHub;
  state: StateFile;
  note: Note;
  gateTimes: GateTimes;
}

/** Merges, and then watches `main`: CI has to stay green and SonarQube has to close the issues. */
export class Merger {
  private readonly deps: MergerDeps;

  constructor(deps: MergerDeps) {
    this.deps = deps;
  }

  async merge(job: Job, plan: Plan, { number, sha }: Pr): Promise<Omit<Ending, "tries">> {
    const { github, note, state } = this.deps;
    const current = await github.pr(number);
    let mergeSha = current.mergeSha;
    if (!mergeSha) {
      const problem = await this.wouldFailMain(number);
      if (problem) {
        note("sonar", "not-merged", `pull request ${number} stays open: ${problem}`, job);
        return { outcome: "ready", why: `${plan.why} Not merged: ${problem}` };
      }
      try {
        mergeSha = await github.merge(current, sha);
      } catch (error) {
        const refused = error instanceof GitHubError && [405, 409, 422].includes(error.status);
        if (!refused) throw error;
        return { outcome: "ready", why: `${plan.why} Not merged: ${error.message}` };
      }
      note("crew", "merged", `merged pull request ${number}`, job, { number, mergeSha });
    }
    const merged = mergeSha;
    state.update(({ jobs }) => {
      const record = jobs.findLast((item) => item.outcome === null);
      if (!record) return;
      record.mergeSha = merged;
      record.step = "waiting for SonarQube to scan main";
    });
    const since = Date.now();
    const keys = job.issues.map((issue) => issue.key);
    // SonarQube takes longer than CI needs to show up, so no time is lost when `main` has no CI.
    const result = await this.confirm(merged, keys);
    await this.watchMainCi(merged, since);
    if (result === "closed") {
      note("sonar", "closed", `${keys.length} issues closed on main`, job);
      return { outcome: "closed", why: plan.why };
    }
    if (result === "open") {
      return { outcome: "needs-you", why: "Merged, but SonarQube still shows an issue as open" };
    }
    return { outcome: "merged", why: `${plan.why} SonarQube has not scanned main yet.` };
  }

  /**
   * SonarQube does not count copied lines in a pull request with fewer than 20 new lines. On `main`
   * the lines of all merges come together, and there they count. So the crew adds them up itself.
   */
  private async wouldFailMain(number: number): Promise<string | null> {
    const { sonar, config } = this.deps;
    const project = config.target.sonarProject;
    const limit = await sonar.copyLimit(project, number);
    if (limit === null) return null;
    const [main, pr] = await Promise.all([
      sonar.newLines(project),
      sonar.newLines(project, number),
    ]);
    // Without copies of its own it can only make the share smaller.
    if (pr.copied === 0) return null;
    const share = (100 * (main.copied + pr.copied)) / (main.lines + pr.lines);
    if (share <= limit) return null;
    return `on main, ${share.toFixed(1)}% of the new lines would be copies, and SonarQube allows ${limit}%`;
  }

  private stopMerging(reason: string): void {
    this.deps.state.update((state) => {
      state.mergingStopped ??= reason;
    });
    this.deps.note("crew", "merging-stopped", `No more merges tonight: ${reason}`);
  }

  private async watchMainCi(sha: string, since: number): Promise<void> {
    const { github, gateTimes } = this.deps;
    const { pollMs, mainStartMs, limitMs } = gateTimes;
    while (Date.now() - since < limitMs) {
      const checks = await github.checks(sha);
      if (checks.failed.length > 0) {
        const names = checks.failed.map((check) => check.name).join(", ");
        this.stopMerging(`CI failed on main after a merge (${names})`);
        return;
      }
      if (checks.total > 0 && checks.pending === 0) return;
      if (checks.total === 0 && Date.now() - since > mainStartMs) return;
      await sleep(pollMs);
    }
  }

  /** Whether SonarQube scanned a `main` that has this merge, and closed the issues there. */
  async confirm(
    mergeSha: string,
    keys: string[],
    limitMs = this.deps.gateTimes.limitMs,
  ): Promise<"closed" | "open" | "unknown"> {
    const { github, sonar, config, state, gateTimes } = this.deps;
    const project = config.target.sonarProject;
    const started = Date.now();
    let looks = 0;
    do {
      const main = await sonar.mainState(project);
      if (main.sha && (await github.contains(main.sha, mergeSha))) {
        if (main.gate === "ERROR" && state.value.before.gate !== "ERROR") {
          this.stopMerging("SonarQube's gate failed on main after a merge");
        }
        if ((await sonar.notClosed(project, keys)).length === 0) return "closed";
        // The search can lag a little behind the scan.
        looks += 1;
        if (looks >= 4) return "open";
      }
      await sleep(Math.min(gateTimes.pollMs, limitMs));
    } while (Date.now() - started < limitMs);
    return looks > 0 ? "open" : "unknown";
  }
}
