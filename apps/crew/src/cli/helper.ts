import { spawn } from "node:child_process";
import { once } from "node:events";

/**
 * Starts a program of ours beside this one, with the same Node options and keys. Whatever happens
 * to it, this process goes on. It gets `settingsFile` as a message, so that nothing a person typed
 * becomes part of a command. Returns how to stop it.
 */
export function startHelper(
  command: readonly string[],
  settingsFile: string,
  onProblem: (error: Error) => void,
): () => void {
  const helper = spawn(process.execPath, [...process.execArgv, ...command], {
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  }).on("error", onProblem);
  helper.send(settingsFile, (error) => {
    if (error) onProblem(error);
  });
  helper.unref();
  helper.channel?.unref();
  return () => {
    helper.kill();
  };
}

/**
 * For the helper: waits for the settings file, and from now on ends with its parent. The line
 * between them breaks even when the parent is killed without a warning. Null when a person started
 * this program.
 */
export async function followParent(): Promise<string | null> {
  if (!process.channel) return null;
  process.once("disconnect", () => process.exit());
  const [settingsFile] = await once(process, "message");
  process.channel?.unref();
  return String(settingsFile);
}
