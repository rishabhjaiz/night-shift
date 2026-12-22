import { spawn } from "node:child_process";

export interface Ran {
  code: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export interface ExecOptions {
  /** The program's whole environment. It never gets ours by accident. */
  env: Record<string, string>;
  cwd?: string;
  timeoutMs: number;
}

export type Exec = (command: string, args: string[], options: ExecOptions) => Promise<Ran>;

const MAX_OUTPUT = 32 * 1024 * 1024;
const GRACE_MS = 5000;
const running = new Set<number>();

function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    // The whole group is gone already.
  }
}

/** Stops everything we started. For when the crew itself is asked to stop. */
export function stopAll(): void {
  for (const pid of running) signalGroup(pid, "SIGKILL");
}

/** Stops a program that outlived a crash of the crew. `marker` must be unique, such as a session id. */
export async function stopLeftover(run: Exec, marker: string): Promise<number> {
  const options = { env: pickEnv(["PATH"]), timeoutMs: 10_000 };
  const { stdout } = await run("ps", ["-axo", "pid=,command="], options);
  const pids = stdout
    .split("\n")
    .filter((line) => line.includes(marker))
    .map((line) => Number.parseInt(line, 10))
    .filter((pid) => pid > 1 && pid !== process.pid);
  for (const pid of pids) signalGroup(pid, "SIGKILL");
  return pids.length;
}

/**
 * Runs a program without a shell, in its own process group. The group is stopped when the program ends
 * or takes too long, so nothing stays behind. A failing program doesn't throw: callers read the code.
 */
export const exec: Exec = (command, args, { env, cwd, timeoutMs }) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const { pid } = child;
    if (pid !== undefined) running.add(pid);
    let timedOut = false;
    let killTimer: NodeJS.Timeout | undefined;
    const timer = setTimeout(() => {
      timedOut = true;
      if (pid === undefined) return;
      signalGroup(pid, "SIGTERM");
      killTimer = setTimeout(() => signalGroup(pid, "SIGKILL"), GRACE_MS);
    }, timeoutMs);
    const stdout = collect(child.stdout);
    const stderr = collect(child.stderr);
    const cleanUp = () => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      if (pid !== undefined) running.delete(pid);
    };
    child.on("error", (error) => {
      cleanUp();
      reject(error);
    });
    child.on("exit", () => {
      if (pid !== undefined) signalGroup(pid, "SIGKILL");
    });
    child.on("close", (code) => {
      cleanUp();
      resolve({ code: code ?? 1, stdout: stdout(), stderr: stderr(), timedOut });
    });
  });

function collect(stream: NodeJS.ReadableStream): () => string {
  const chunks: Buffer[] = [];
  let size = 0;
  stream.on("data", (chunk: Buffer) => {
    size += chunk.length;
    if (size <= MAX_OUTPUT) chunks.push(chunk);
  });
  return () => Buffer.concat(chunks).toString("utf8");
}

export async function mustRun(
  run: Exec,
  command: string,
  args: string[],
  options: ExecOptions,
): Promise<string> {
  const ran = await run(command, args, options);
  if (ran.code === 0 && !ran.timedOut) return ran.stdout;
  const why = ran.timedOut ? "took too long" : ran.stderr.trim().slice(-1500);
  throw new Error(`${command} ${args[0] ?? ""} failed: ${why || `exit code ${ran.code}`}`);
}

/** Only the named variables, so that no key travels along. */
export function pickEnv(names: string[], env = process.env): Record<string, string> {
  return Object.fromEntries(names.flatMap((name) => (env[name] ? [[name, env[name]]] : [])));
}
