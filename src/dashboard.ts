import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { type Exec, pickEnv } from "./exec.ts";
import { readJson } from "./files.ts";
import { createRedactor } from "./redact.ts";
import { Runs } from "./runs.ts";

const PAGE = new URL("./dashboard.html", import.meta.url);
const FONT = new URL("./fonts/figtree.woff2", import.meta.url);

function answer(runs: Runs, current: string, request: IncomingMessage, response: ServerResponse) {
  const send = (status: number, type: string, body: string | Buffer, extra = {}) =>
    response
      .writeHead(status, {
        "content-type": type,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        ...extra,
      })
      .end(body);
  // Other websites could point their own name at this address. They can't fake this header.
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(request.headers.host ?? "")) {
    send(403, "text/plain", "Only for this computer");
    return;
  }
  const url = new URL(request.url ?? "/", "http://localhost");
  const name = url.searchParams.get("run") ?? current;
  const run = runs.get(name);
  if (request.method !== "GET") send(405, "text/plain", "Read only");
  else if (!run && name === current) {
    send(503, "text/plain", "The night has not started yet. Reload in a minute.");
  } else if (!run) send(404, "text/plain", "Not found");
  else if (url.pathname === "/api/runs") {
    send(200, "application/json", JSON.stringify({ runs: runs.list(), run }));
  } else if (url.pathname === "/api/reasoning") {
    // Only names from the saved run are used in a path.
    const job = run.details.jobs.find((item) => item.id === url.searchParams.get("job"));
    const tries = Array.from({ length: job?.tries ?? 0 }, (_, i) => `try-${i + 1}`);
    const folder = tries.find((item) => item === `try-${url.searchParams.get("try")}`);
    if (!job || !folder) {
      send(404, "text/plain", "Not found");
      return;
    }
    const dir = join(runs.root, run.summary.name, "jobs", job.id, folder);
    const decision = readJson(join(dir, "decision.json"));
    const steps = readJson(join(dir, "reasoning.json"));
    const diffFile = join(dir, "change.diff");
    const diff = existsSync(diffFile) ? createRedactor()(readFileSync(diffFile, "utf8")) : "";
    send(200, "application/json", JSON.stringify({ decision, steps, diff }));
  } else if (url.pathname === "/figtree.woff2") send(200, "font/woff2", readFileSync(FONT));
  else if (url.pathname === "/") {
    const nonce = randomBytes(16).toString("base64");
    const inline = JSON.stringify({ runs: runs.list(), run }).replaceAll("<", "\\u003c");
    const page = readFileSync(PAGE, "utf8")
      .replaceAll("NONCE", nonce)
      .replace('"DATA"', () => inline);
    const policy = `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; font-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`;
    send(200, "text/html; charset=utf-8", page, { "content-security-policy": policy });
  } else send(404, "text/plain", "Not found");
}

export interface Dashboard {
  url: string;
  server: Server;
}

/** Shows this run, and the others in its folder. It only reads files, and only this computer can reach it. */
export async function startDashboard(runDir: string, port: number): Promise<Dashboard> {
  const runs = new Runs(dirname(runDir));
  const server = createServer((request, response) => {
    try {
      answer(runs, basename(runDir), request, response);
    } catch {
      response.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, server };
}

const BROWSERS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

export function findBrowser(): string | null {
  return BROWSERS.find((file) => existsSync(file)) ?? null;
}

/** Takes one picture in a separate, empty browser profile. Returns the file. */
export async function takePicture(
  run: Exec,
  browser: string,
  url: string,
  runDir: string,
): Promise<string> {
  const folder = join(runDir, "screenshots");
  mkdirSync(folder, { recursive: true });
  const name = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const file = join(folder, `${name}.png`);
  const profile = await mkdtemp(join(tmpdir(), "debt-crew-browser-"));
  try {
    const args = [
      "--headless=new",
      "--no-first-run",
      "--disable-extensions",
      "--hide-scrollbars",
      "--window-size=1440,1000",
      `--user-data-dir=${profile}`,
      `--screenshot=${file}`,
      url,
    ];
    const env = pickEnv(["PATH", "HOME", "TMPDIR", "LANG"]);
    // Chrome sometimes stays open after the picture is saved, so the file counts and not the exit.
    await run(browser, args, { env, timeoutMs: 20_000 });
    if (!existsSync(file)) throw new Error("the browser saved no picture");
    return file;
  } finally {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
