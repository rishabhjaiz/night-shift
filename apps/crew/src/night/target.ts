import { join } from "node:path";
import type { Config } from "../config/config.ts";
import { createSandbox, type Sandbox } from "../integrations/docker.ts";
import { CodeBase } from "../integrations/git.ts";
import type { Exec } from "../platform/exec.ts";
import type { Note } from "./job-context.ts";

interface TargetDeps {
  config: Config;
  run: Exec;
  runDir: string;
  note: Note;
  /** Replaced in tests. */
  cloneUrl?: string;
  sandbox?: Sandbox;
}

/** The night's copy of the repo that is being fixed, and the sandbox that runs its tests. */
export class Target {
  private readonly deps: TargetDeps;
  private readonly dir: string;
  private current: CodeBase | null = null;
  private box: Sandbox | null = null;
  private old = false;

  constructor(deps: TargetDeps) {
    this.deps = deps;
    this.dir = join(deps.runDir, "code");
  }

  /** Copies the newest code, with a sandbox that has its dependencies. */
  async refresh(): Promise<CodeBase> {
    const { config, run, note, cloneUrl } = this.deps;
    const url = cloneUrl ?? `https://github.com/${config.target.repo}.git`;
    const code = await CodeBase.clone(run, url, this.dir);
    this.current = code;
    note("crew", "code", `Copied ${config.target.repo} at ${code.commit.slice(0, 10)}`);
    this.old = false;
    this.box = null;
    await this.sandbox();
    return code;
  }

  /** The code to start the next job from. Copied again after a merge, when `main` has moved on. */
  async newest(): Promise<CodeBase> {
    return this.current && !this.old ? this.current : this.refresh();
  }

  /** The code of the job that is going on. After a restart, the copy that is there already. */
  async code(): Promise<CodeBase> {
    this.current ??= await CodeBase.open(this.deps.run, this.dir);
    return this.current;
  }

  async sandbox(): Promise<Sandbox> {
    const { config, run, runDir } = this.deps;
    this.box ??=
      this.deps.sandbox ?? (await createSandbox(run, await this.code(), config.target, runDir));
    return this.box;
  }

  /** A fix can only be judged by tests that passed before it. */
  async mustPassUntouched(): Promise<void> {
    const { config, note } = this.deps;
    const sandbox = await this.sandbox();
    for (const command of [config.target.test, config.target.lint]) {
      const result = await sandbox.test(command, null);
      if (!result.ok) {
        throw new Error(`"${command}" already fails before any change:\n${result.output}`);
      }
    }
    note("checks", "baseline", "Tests and lint pass on the untouched code");
  }

  mainMoved(): void {
    this.old = true;
  }

  /** The image is built again before the next test, in case it is what went missing. */
  forgetSandbox(): void {
    this.box = null;
  }
}
