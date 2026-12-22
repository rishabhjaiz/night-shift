import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { type Config, parseConfig } from "../src/config.ts";

export function testConfig(): Config {
  const example = readFileSync(new URL("../tonight.example.yml", import.meta.url), "utf8");
  return parseConfig(example.replace("OWNER/REPO", "me/app").replace("PROJECT_KEY", "me_app"));
}

export function tempDir(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), "debt-crew-"));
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
