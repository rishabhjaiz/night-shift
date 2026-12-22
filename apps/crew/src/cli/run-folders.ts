import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ConfigError } from "../config/config.ts";
import type { NightState } from "../domain/night.ts";
import { readJson } from "../storage/files.ts";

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

/** The last night, and whether a crew works on it right now. Null before the first one. */
export function newestNight(): { state: NightState; running: boolean } | null {
  const names = existsSync(RUNS) ? readdirSync(RUNS).sort().reverse() : [];
  for (const name of names) {
    const state = readJson<NightState>(join(RUNS, name, "state.json"));
    if (state) {
      return { state, running: state.endedAt === null && workingPid(join(RUNS, name)) > 0 };
    }
  }
  return null;
}
