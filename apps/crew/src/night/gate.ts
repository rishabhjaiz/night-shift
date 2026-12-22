import { setTimeout as sleep } from "node:timers/promises";
import type { GitHub, PullRequest } from "../integrations/github.ts";
import type { SonarClient } from "../integrations/sonar.ts";

export interface GateReport {
  ok: boolean;
  /** False when another try by Tirion can't help, for example because CI never started. */
  retry: boolean;
  by: "ci" | "sonar";
  problems: string[];
}

export interface GateTimes {
  pollMs: number;
  /** How long CI may take to show up at all. */
  startMs: number;
  limitMs: number;
  /** How long CI may take to show up on `main` after a merge. Many projects have none there. */
  mainStartMs: number;
}

export const GATE_TIMES: GateTimes = {
  pollMs: 15_000,
  startMs: 5 * 60_000,
  limitMs: 30 * 60_000,
  mainStartMs: 60_000,
};

/** Waits for CI and for SonarQube's gate on exactly this commit. Silence is never a pass. */
export async function waitForGate(
  github: GitHub,
  sonar: SonarClient,
  project: string,
  pr: Pick<PullRequest, "number" | "sha">,
  times: GateTimes = GATE_TIMES,
): Promise<GateReport> {
  const started = Date.now();
  let settled = 0;
  let ciDone = false;
  while (Date.now() - started < times.limitMs) {
    if (!ciDone) {
      const checks = await github.checks(pr.sha);
      if (checks.failed.length > 0) {
        return {
          ok: false,
          retry: true,
          by: "ci",
          problems: await ciProblems(github, checks.failed),
        };
      }
      const quiet = checks.total > 0 && checks.pending === 0;
      settled = quiet ? settled + 1 : 0;
      // Asked twice, because a workflow can add its next check a moment after the last one ends.
      ciDone = settled >= 2;
      if (checks.total === 0 && Date.now() - started > times.startMs) {
        const problems = ["No CI check started. Is GitHub Actions switched on for this repo?"];
        return { ok: false, retry: false, by: "ci", problems };
      }
    }
    if (ciDone) {
      const gate = await sonar.pullRequestGate(project, pr.number);
      if (gate?.sha === pr.sha && gate.status !== null) {
        const issues = await sonar.newIssues(project, pr.number);
        const problems = issues.map((i) => `${i.path}:${i.line ?? 1} ${i.rule} ${i.message}`);
        if (gate.status !== "OK")
          problems.unshift(...(await sonar.failedConditions(project, pr.number)));
        const ok = gate.status === "OK" && problems.length === 0;
        return { ok, retry: true, by: "sonar", problems };
      }
    }
    await sleep(times.pollMs);
  }
  const what = ciDone ? "SonarQube did not analyse this commit" : "CI did not finish";
  const problems = [`${what} within ${Math.round(times.limitMs / 60_000)} minutes`];
  return { ok: false, retry: false, by: ciDone ? "sonar" : "ci", problems };
}

async function ciProblems(
  github: GitHub,
  failed: { name: string; jobId: number | null }[],
): Promise<string[]> {
  const problems = [`CI failed: ${failed.map((check) => check.name).join(", ")}`];
  const jobId = failed.find((check) => check.jobId !== null)?.jobId;
  const log = jobId ? await github.logTail(jobId, 3000) : "";
  return log ? [...problems, `The end of the log:\n${log}`] : problems;
}
