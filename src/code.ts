import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { type Exec, mustRun, pickEnv } from "./exec.ts";

export interface ChangedFile {
  path: string;
  /** Git's letter: A added, M modified, D deleted, T type changed. */
  status: string;
  oldMode: string;
  newMode: string;
  /** Null for a binary file. */
  added: number | null;
  removed: number | null;
}

export interface Change {
  files: ChangedFile[];
  diff: string;
}

/** Git without this computer's login, settings or hooks. */
export function gitEnv(): Record<string, string> {
  return {
    ...pickEnv(["PATH", "HOME", "TMPDIR"]),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "false",
    GIT_SSH_COMMAND: "false",
    GIT_LFS_SKIP_SMUDGE: "1",
    LC_ALL: "C",
  };
}

const NO_HOOKS = ["-c", "core.hooksPath=/dev/null"];

/** The untouched code of the target. Every job starts from this one commit. */
export class CodeBase {
  readonly dir: string;
  readonly commit: string;
  private readonly run: Exec;

  private constructor(run: Exec, dir: string, commit: string) {
    this.run = run;
    this.dir = dir;
    this.commit = commit;
  }

  static async clone(run: Exec, url: string, dir: string): Promise<CodeBase> {
    await rm(dir, { recursive: true, force: true });
    const args = [...NO_HOOKS, "clone", "--quiet", "--depth", "1", url, dir];
    await mustRun(run, "git", args, { env: gitEnv(), timeoutMs: 10 * 60_000 });
    return CodeBase.open(run, dir);
  }

  static async open(run: Exec, dir: string): Promise<CodeBase> {
    const options = { env: gitEnv(), cwd: dir, timeoutMs: 60_000 };
    const commit = (await mustRun(run, "git", ["rev-parse", "HEAD"], options)).trim();
    return new CodeBase(run, dir, commit);
  }

  private git(args: string[], env: Record<string, string> = {}): Promise<string> {
    const options = { env: { ...gitEnv(), ...env }, cwd: this.dir, timeoutMs: 120_000 };
    return mustRun(this.run, "git", [...NO_HOOKS, ...args], options);
  }

  /** A separate copy for Tirion, with no remote to push to. */
  async makeCopy(copy: string): Promise<void> {
    await rm(copy, { recursive: true, force: true });
    await this.git(["clone", "--quiet", "--no-hardlinks", `file://${this.dir}`, copy]);
    await this.git(["-C", copy, "remote", "remove", "origin"]);
  }

  /** Puts an earlier try's change into a fresh copy, for a try that a crash cut off halfway. */
  async applyDiff(copy: string, diffFile: string): Promise<void> {
    await this.git(["-C", copy, "apply", "--whitespace=nowarn", diffFile]);
  }

  /**
   * What differs between the copy and the starting commit, new files included. Only our own git folder is
   * used, so nothing Tirion does to the copy's git settings can hide a change. The changed files are also
   * written to `filesDir`, and that is what gets tested.
   */
  async readChange(copy: string, filesDir: string): Promise<Change> {
    const env = { GIT_INDEX_FILE: join(this.dir, ".git", "crew-index") };
    const tree = [`--git-dir=${join(this.dir, ".git")}`, `--work-tree=${copy}`];
    const plain = ["--no-renames", "--no-ext-diff", "--no-textconv"];
    await rm(env.GIT_INDEX_FILE, { force: true });
    await this.git([...tree, "read-tree", this.commit], env);
    await this.git([...tree, "add", "--all", "--", copy], env);
    const diff = (...args: string[]) =>
      this.git([...tree, "diff", "--cached", ...plain, ...args, this.commit], env);
    const files = parseChange(await diff("--raw", "-z"), await diff("--numstat", "-z"));

    await rm(filesDir, { recursive: true, force: true });
    await mkdir(filesDir, { recursive: true });
    const present = files.filter((file) => file.status !== "D").map((file) => file.path);
    if (present.length > 0 && files.every(isPlainFile)) {
      await this.git([...tree, "checkout-index", `--prefix=${filesDir}/`, "--", ...present], env);
    }
    return { files, diff: await diff("--binary") };
  }
}

export function isPlainFile(file: ChangedFile): boolean {
  return file.newMode === "100644" || file.newMode === "100755" || file.status === "D";
}

export function parseChange(raw: string, numstat: string): ChangedFile[] {
  const counts = new Map<string, [number | null, number | null]>();
  for (const entry of numstat.split("\0").filter(Boolean)) {
    const [added = "", removed = "", ...path] = entry.split("\t");
    const count = (text: string) => (text === "-" ? null : Number(text));
    counts.set(path.join("\t"), [count(added), count(removed)]);
  }
  const parts = raw.split("\0");
  const files: ChangedFile[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const [oldMode = "", newMode = "", , , status = ""] = (parts[i] ?? "").slice(1).split(" ");
    const path = parts[i + 1] ?? "";
    const [added, removed] = counts.get(path) ?? [null, null];
    files.push({ path, status, oldMode, newMode, added, removed });
  }
  return files;
}
