import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import type { Config } from "../src/config/config.ts";
import { parseConfig } from "../src/config/load.ts";
import { gitEnv } from "../src/integrations/git.ts";

export function testConfig(): Config {
  const example = readFileSync(new URL("../../../tonight.example.yml", import.meta.url), "utf8");
  return parseConfig(example.replace("OWNER/REPO", "me/app").replace("PROJECT_KEY", "me_app"));
}

export function tempDir(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), "nocturnal-workers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export async function fakeServer(
  t: TestContext,
  handler: (url: URL, request: IncomingMessage, response: ServerResponse) => void,
): Promise<string> {
  const server = createServer((request, response) =>
    handler(new URL(request.url ?? "/", "http://localhost"), request, response),
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A tiny repo to work on. Returns its folder. */
export function makeRepo(root: string): string {
  const dir = join(root, "origin");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src/a.js"), "one\ntwo\n");
  writeFileSync(join(dir, "keep.js"), "keep\n");
  writeFileSync(join(dir, ".gitignore"), "node_modules/\n");
  const git = (...args: string[]) =>
    execFileSync("/usr/bin/git", args, { cwd: dir, env: gitEnv() });
  git("init", "--quiet", "--initial-branch=main");
  git("add", ".");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "--quiet", "-m", "start");
  return dir;
}
