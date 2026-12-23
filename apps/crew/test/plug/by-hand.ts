import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { newestNight, RUNS } from "../../src/cli/run-folders.ts";

/*
 * For a demo: shows the night that is running, or pulls its plug. Like a power cut, the crew gets no
 * chance to save anything.
 */

const CREW = "apps/crew/src/cli/main.ts";

/** The system can give the number of a dead crew to another program. That one must not be killed. */
function isCrew(pid: number): boolean {
  try {
    return execFileSync("/bin/ps", ["-o", "command=", "-p", String(pid)], {
      encoding: "utf8",
    }).includes(CREW);
  } catch {
    return false;
  }
}

/** Shows what the newest night is doing. With `pull`, it kills the crew at once. */
export function plugByHand(pull: boolean, root = RUNS, isOurs = isCrew): string {
  const night = newestNight(root);
  if (!night) return "There is no night yet. Start one with: npm run try";
  const folder = relative(process.cwd(), night.runDir);
  if (night.state?.endedAt) return `Nothing is running. The last night has ended: ${folder}`;
  const pid = Number(readFileSync(join(night.runDir, "crew.pid"), "utf8"));
  if (!night.running || !isOurs(pid)) {
    return `The crew is dead, in the middle of ${folder}\nGo on with: npm run resume`;
  }
  const step = night.state?.jobs.findLast((job) => job.outcome === null)?.step;
  const now = step ? `at the step "${step}"` : "before or between two jobs";
  if (!pull)
    return `The crew is alive: process ${pid}, ${now}\nPull the plug with: npm run plug:pull`;
  process.kill(pid, "SIGKILL");
  const next = night.state
    ? "Go on with: npm run resume"
    : "It had not saved anything yet, so start again";
  return `Plug pulled. Process ${pid} is dead, ${now}\n${next}`;
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  console.log(plugByHand(process.argv.includes("--pull")));
}
