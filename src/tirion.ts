import { randomBytes } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { type Exec, pickEnv, type Ran } from "./exec.ts";

export interface Decision {
  changed: string;
  why: string;
  considered: string;
  unsure: string;
}

export interface TirionUsage {
  inputTokens: number;
  outputTokens: number;
  /** Tirion's own estimate. It runs on your own AI plan, so this is not a bill. */
  estimatedUsd: number | null;
}

export interface TirionRun {
  ok: boolean;
  problem: string;
  decision: Decision | null;
  /** Null when Tirion didn't say. That is unknown, not zero. */
  usage: TirionUsage | null;
  /** The raw session, or null when it could not be exported. */
  session: string | null;
}

export interface TirionTask {
  taskFile: string;
  copy: string;
  /** A folder for files that are only needed for a moment. */
  dir: string;
  /** Called with the session's id before every start, so that limits and the log survive a crash. */
  beforeStart(sessionId: string): void;
  /** Called when that start never reached the model, so it cost nothing. */
  neverStarted?(): void;
}

export type Tirion = (task: TirionTask) => Promise<TirionRun>;

/** Tirion never reached its model, so nothing is wrong with the job. */
export class TirionUnavailable extends Error {}

const LIMIT_SECONDS = 900;
const CONNECTION_LOST = 75;
const PAUSES_MS = [30_000, 120_000, 300_000, 600_000];

export function tirionArgs(taskFile: string, copy: string, sessionId: string): string[] {
  return [
    ...["--prompt", `@${taskFile}`, "--cd", copy, "--format", "result-json"],
    ...["--mode", "build", "--access", "workspace", "--shell-sandbox", "required"],
    ...["--prompt-permission-mode", "fail-on-ask", "--no-memory-auto-save"],
    ...["--timeout", String(LIMIT_SECONDS), "--session-id", sessionId],
  ];
}

/** No keys, and no way to this computer's GitHub or git login. Tirion uses its own sign-in. */
export function tirionEnv(env = process.env): Record<string, string> {
  const { PATH = "", ...rest } = pickEnv(
    ["PATH", "HOME", "USER", "LOGNAME", "SHELL", "TMPDIR", "LANG"],
    env,
  );
  return {
    ...rest,
    // Tirion's installer puts it here, and not every terminal looks there.
    PATH: `${PATH}:${rest.HOME ?? ""}/.local/bin`,
    GH_TOKEN: "no-github-login-here",
    GH_CONFIG_DIR: "/dev/null",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_TERMINAL_PROMPT: "0",
    GIT_SSH_COMMAND: "false",
  };
}

/** Finds a missing program before the night starts, not in the middle of it. */
export async function checkTools(run: Exec): Promise<void> {
  const tools = [
    ["git", "--version"],
    ["docker", "version"],
    ["tirion", "--version"],
  ] as const;
  for (const [tool, arg] of tools) {
    const docker = pickEnv(["DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_CONFIG"]);
    const options = { env: { ...tirionEnv(), ...docker }, timeoutMs: 30_000 };
    const code = await run(tool, [arg], options).then(
      (ran) => ran.code,
      () => null,
    );
    if (code === null) throw new Error(`${tool} is not installed, or not in your PATH`);
    if (code !== 0) throw new Error(`${tool} doesn't answer. Is it running?`);
  }
}

interface RawResult {
  outcome?: { status?: string };
  error?: string;
  final_text?: string;
  model_steps?: number;
  usage?: {
    turn?: { input_tokens?: number; output_tokens?: number; estimated_usd_micros?: number };
  };
}

export function createTirion(run: Exec, pauses = PAUSES_MS): Tirion {
  return async (task) => {
    for (const pause of [...pauses, null]) {
      const sessionId = randomBytes(8).toString("hex");
      task.beforeStart(sessionId);
      const ran = await run("tirion", tirionArgs(task.taskFile, task.copy, sessionId), {
        env: tirionEnv(),
        cwd: task.copy,
        timeoutMs: (LIMIT_SECONDS + 60) * 1000,
      });
      const result = parseResult(ran.stdout);
      if (neverStarted(ran, result)) {
        task.neverStarted?.();
        const why = result?.error ?? ran.stderr.trim().slice(-500);
        if (pause === null) throw new TirionUnavailable(`Tirion could not work: ${why}`);
        await sleep(pause);
        continue;
      }
      const ok = ran.code === 0 && !ran.timedOut && result?.outcome?.status === "completed";
      return {
        ok,
        problem: ok ? "" : describeProblem(ran, result),
        decision: readDecision(result?.final_text ?? ""),
        usage: readUsage(result),
        session: await exportSession(run, sessionId, task),
      };
    }
    throw new TirionUnavailable("Tirion could not work");
  };
}

/** A lost connection, or an end before the model did anything, such as a used-up plan. */
function neverStarted(ran: Ran, result: RawResult | null): boolean {
  if (ran.timedOut) return false;
  return ran.code === CONNECTION_LOST || (ran.code !== 0 && !result?.model_steps);
}

function parseResult(stdout: string): RawResult | null {
  try {
    return JSON.parse(stdout) as RawResult;
  } catch {
    return null;
  }
}

function describeProblem(ran: Ran, result: RawResult | null): string {
  if (ran.timedOut) return `Stopped after ${LIMIT_SECONDS / 60} minutes`;
  if (result?.error?.includes("requested permission")) {
    return "A command needed an approval that nobody can give at night, such as deleting a file";
  }
  return result?.error ?? (ran.stderr.trim().slice(-500) || `Tirion ended with code ${ran.code}`);
}

function readUsage(result: RawResult | null): TirionUsage | null {
  const turn = result?.usage?.turn;
  if (turn?.input_tokens === undefined || turn.output_tokens === undefined) return null;
  const micros = turn.estimated_usd_micros;
  return {
    inputTokens: turn.input_tokens,
    outputTokens: turn.output_tokens,
    estimatedUsd: typeof micros === "number" ? micros / 1_000_000 : null,
  };
}

/** Tirion is asked for one JSON object, and may still put words or a code fence around it. */
export function readDecision(text: string): Decision | null {
  try {
    const value = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const { changed, why, considered, unsure } = value as Record<string, unknown>;
    const all = [changed, why, considered, unsure];
    if (!all.every((item) => typeof item === "string")) return null;
    return { changed, why, considered, unsure } as Decision;
  } catch {
    return null;
  }
}

async function exportSession(
  run: Exec,
  sessionId: string,
  { copy, dir }: TirionTask,
): Promise<string | null> {
  const file = join(dir, "session.tmp.json");
  try {
    await run("tirion", ["sessions", "export", sessionId, "--output", file], {
      env: tirionEnv(),
      cwd: copy,
      timeoutMs: 60_000,
    });
    return await readFile(file, "utf8");
  } catch {
    return null;
  } finally {
    await rm(file, { force: true });
    await rm(`${file}.atif`, { recursive: true, force: true });
  }
}
