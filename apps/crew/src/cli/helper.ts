import { spawn } from "node:child_process";

/**
 * Starts a program of ours beside this one, with the same Node options and keys. Whatever happens
 * to it, this process goes on. Returns how to stop it.
 */
export function startHelper(
  file: string,
  args: string[],
  onProblem: (error: Error) => void,
): () => void {
  const helper = spawn(process.execPath, [...process.execArgv, file, ...args], {
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  }).on("error", onProblem);
  helper.unref();
  helper.channel?.unref();
  return () => {
    helper.kill();
  };
}

/** For the helper: the line to its parent breaks even when that one is killed with no warning. */
export function endWithParent(): void {
  if (!process.channel) return;
  process.once("disconnect", () => process.exit());
  process.channel.unref();
}
