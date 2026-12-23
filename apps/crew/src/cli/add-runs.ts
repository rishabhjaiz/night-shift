import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { NightState } from "../domain/night.ts";
import { gitEnv } from "../integrations/git.ts";
import { type Exec, mustRun } from "../platform/exec.ts";
import type { Redact } from "../platform/redact.ts";
import { readJson } from "../storage/files.ts";

/** What is worth sharing. Everything else stays here, such as the copies of the target's code. */
const SHARED = [
  /^(?:report\.md|plug-test\.md|night-shift\.log|events\.jsonl|settings\.json|state\.json|traces\.json)$/,
  /^jobs\/[^/]+\/try-\d+\/(?:task\.md|change\.diff|decision\.json|reasoning\.(?:json|md)|pr\.json)$/,
  /^screenshots\/[^/]+\.png$/,
];

function sharedFiles(runDir: string): string[] {
  return readdirSync(runDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => {
      const name = relative(runDir, file).replaceAll(sep, "/");
      return SHARED.some((pattern) => pattern.test(name));
    });
}

/** The runs that git knows, so they went through the check below. */
export async function sharedRuns(folder: string, run: Exec): Promise<string[]> {
  const options = { env: gitEnv(), cwd: folder, timeoutMs: 60_000 };
  const files = await mustRun(run, "git", ["ls-files", "-z"], options);
  return [...new Set(files.split("\0").flatMap((file) => file.split("/")[0] || []))];
}

/**
 * Gets the finished runs ready for a commit. If any file still has a secret or the path of the home
 * folder in it, nothing is added at all. Returns the names of the runs.
 */
export async function addRuns(folder: string, redact: Redact, run: Exec): Promise<string[]> {
  const names = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => readJson<NightState>(join(folder, name, "state.json"))?.endedAt)
    .sort();
  const files = names.flatMap((name) => sharedFiles(join(folder, name)));
  const unsafe = files.filter((file) => {
    if (file.endsWith(".png")) return false;
    const text = readFileSync(file, "utf8");
    return redact(text) !== text;
  });
  if (unsafe.length > 0) {
    const list = unsafe.map((file) => relative(folder, file)).join("\n");
    throw new Error(
      `Nothing was added. These files have a secret or a private path in them:\n${list}`,
    );
  }
  if (files.length > 0) {
    // By force, because .gitignore keeps runs out. That way nobody adds one without this check.
    const args = ["add", "--force", "--", ...files.map((file) => relative(folder, file))];
    await mustRun(run, "git", args, { env: gitEnv(), cwd: folder, timeoutMs: 60_000 });
  }
  return names;
}
