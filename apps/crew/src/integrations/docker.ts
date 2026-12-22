import { createHash, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Config } from "../config/config.ts";
import { type Exec, pickEnv, type Ran } from "../platform/exec.ts";
import type { CodeBase } from "./git.ts";

export interface TestResult {
  ok: boolean;
  /** The end of what the command printed. */
  output: string;
}

export interface Sandbox {
  /** Runs one command on the untouched code, with the files in `filesDir` laid over it. */
  test(command: string, filesDir: string | null): Promise<TestResult>;
}

const WORK = "/work/repo";
const INSTALL_MS = 15 * 60_000;
const TEST_MS = 10 * 60_000;
const DOCKER_FAILED = 125;

const dockerEnv = () =>
  pickEnv(["PATH", "HOME", "DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_CONFIG", "TMPDIR"]);

/**
 * Builds one image with the untouched code and its dependencies. This is the only step with a network.
 * The target's code runs in Docker and nowhere else.
 */
export async function createSandbox(
  run: Exec,
  code: CodeBase,
  target: Config["target"],
  runDir: string,
): Promise<Sandbox> {
  const dockerfile = [
    `FROM ${target.image}`,
    "USER root",
    // Not right under /, because some tests look at the parent folder.
    `RUN mkdir -p ${WORK} && chown -R 1000:1000 /work`,
    `WORKDIR ${WORK}`,
    "ENV HOME=/tmp/home CI=true",
    "USER 1000:1000",
    "COPY --chown=1000:1000 . .",
    `RUN ${JSON.stringify(["sh", "-c", target.install])}`,
    "",
  ].join("\n");
  const file = join(runDir, "Dockerfile");
  await writeFile(file, dockerfile);
  // Docker reads this one instead of the target's own .dockerignore, which could leave files out.
  await writeFile(`${file}.dockerignore`, ".git\n");
  const hash = createHash("sha256").update(`${target.repo}\n${code.commit}\n${dockerfile}`);
  const image = `nocturnal-workers:${hash.digest("hex").slice(0, 16)}`;
  const build = await run("docker", ["build", "--file", file, "--tag", image, code.dir], {
    env: dockerEnv(),
    timeoutMs: INSTALL_MS,
  });
  if (build.code !== 0 || build.timedOut) {
    throw new Error(`Docker could not install the target:\n${endOf(build, 2000)}`);
  }

  return {
    async test(command, filesDir) {
      const name = `nocturnal-workers-${randomUUID()}`;
      const ran = await run("docker", runArgs(name, image, command, filesDir), {
        env: dockerEnv(),
        timeoutMs: TEST_MS,
      });
      if (ran.timedOut) {
        await run("docker", ["rm", "--force", name], { env: dockerEnv(), timeoutMs: 60_000 });
        return { ok: false, output: `Stopped after ${TEST_MS / 60_000} minutes.\n${endOf(ran)}` };
      }
      if (ran.code === DOCKER_FAILED) throw new Error(`Docker failed: ${endOf(ran, 1000)}`);
      return { ok: ran.code === 0, output: endOf(ran) };
    },
  };
}

export function runArgs(
  name: string,
  image: string,
  command: string,
  filesDir: string | null,
): string[] {
  const mount = filesDir ? ["--mount", `type=bind,source=${filesDir},target=/change,readonly`] : [];
  const overlay = filesDir ? `cp -R /change/. ${WORK}/ && ` : "";
  return [
    ...["run", "--rm", "--init", "--name", name, "--pull", "never"],
    ...["--network", "none", "--cap-drop", "ALL", "--security-opt", "no-new-privileges"],
    ...["--user", "1000:1000", "--memory", "4g", "--cpus", "2", "--pids-limit", "1024"],
    ...mount,
    ...[image, "sh", "-c", `${overlay}{ ${command}\n}`],
  ];
}

function endOf(ran: Ran, length = 4000): string {
  return `${ran.stdout}\n${ran.stderr}`.trim().slice(-length);
}
