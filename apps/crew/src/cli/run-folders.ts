import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ConfigError } from "../config/config.ts";
import type { NightNow, NightState } from "../domain/night.ts";
import { readJson } from "../storage/files.ts";
import { readEvents } from "../storage/run-log.ts";
import { stopAsked } from "../storage/stop-request.ts";

export const RUNS = "runs";

export const newRunFolder = (): string =>
  resolve(RUNS, new Date().toISOString().replaceAll(/[:.]/g, "-"));

/** Null when there is none. */
export function findRun(wanted: (state: NightState) => boolean): string | null {
  const names = existsSync(RUNS) ? readdirSync(RUNS).sort().reverse() : [];
  const found = names.find((name) => {
    const state = readJson<NightState>(join(RUNS, name, "state.json"));
    return state !== null && wanted(state);
  });
  return found ? resolve(RUNS, found) : null;
}

export function lastRun(wanted: (state: NightState) => boolean): string {
  const found = findRun(wanted);
  if (!found) throw new ConfigError("There is no such night in runs/");
  return found;
}

const pidFile = (runDir: string): string => join(runDir, "crew.pid");

/** The process that works on this night, or 0. */
function workingPid(runDir: string): number {
  const file = pidFile(runDir);
  const pid = existsSync(file) ? Number(readFileSync(file, "utf8")) : 0;
  try {
    return pid > 0 && pid !== process.pid && process.kill(pid, 0) ? pid : 0;
  } catch {
    // That crew is gone.
    return 0;
  }
}

/** Two crews on one night would do everything twice. */
export function claim(runDir: string): void {
  const pid = workingPid(runDir);
  if (pid) throw new ConfigError(`This night is still running, as process ${pid}`);
  writeFileSync(pidFile(runDir), String(process.pid));
}

const folderTime = (name: string): number =>
  Date.parse(name.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z$/, "T$1:$2:$3.$4Z"));

/** The last night, and what is happening to it right now. Null before the first one. */
export function newestNight(root = RUNS): NightNow | null {
  const names = existsSync(root) ? readdirSync(root).sort().reverse() : [];
  let failedStart: number | null = null;
  for (const name of names) {
    const startedAt = folderTime(name);
    if (Number.isNaN(startedAt)) continue;
    const runDir = resolve(root, name);
    const state = readJson<NightState>(join(runDir, "state.json"));
    const running = state?.endedAt == null && workingPid(runDir) > 0;
    // A night has no state yet while it runs the target's own tests.
    if (!state && !running) {
      failedStart ??= startedAt;
      continue;
    }
    const last = running ? readEvents(join(runDir, "events.jsonl")).at(-1) : undefined;
    return {
      ...{ runDir, state, running, startedAt, failedStart },
      stopping: stopAsked(runDir),
      last: last ? { type: last.type, message: last.message, at: Date.parse(last.time) } : null,
    };
  }
  return failedStart === null
    ? null
    : {
        runDir: "",
        state: null,
        running: false,
        startedAt: 0,
        failedStart,
        stopping: false,
        last: null,
      };
}
