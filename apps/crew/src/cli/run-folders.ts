import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ConfigError } from "../config/config.ts";
import type { NightState } from "../domain/night.ts";
import { readJson } from "../storage/files.ts";

export const RUNS = "runs";

export const newRunFolder = (): string =>
  resolve(RUNS, new Date().toISOString().replaceAll(/[:.]/g, "-"));

export function lastRun(wanted: (state: NightState) => boolean): string {
  const names = existsSync(RUNS) ? readdirSync(RUNS).sort().reverse() : [];
  const found = names.find((name) => {
    const state = readJson<NightState>(join(RUNS, name, "state.json"));
    return state !== null && wanted(state);
  });
  if (!found) throw new ConfigError("There is no such night in runs/");
  return resolve(RUNS, found);
}

/** Two crews on one night would do everything twice. */
export function claim(runDir: string): void {
  const file = join(runDir, "crew.pid");
  const pid = existsSync(file) ? Number(readFileSync(file, "utf8")) : 0;
  let alive = false;
  try {
    alive = pid > 0 && pid !== process.pid && process.kill(pid, 0);
  } catch {
    // That crew is gone.
  }
  if (alive) throw new ConfigError(`This night is still running, as process ${pid}`);
  writeFileSync(file, String(process.pid));
}
