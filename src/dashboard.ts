import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Config } from "./config.ts";
import { readEvents } from "./events.ts";
import { type Exec, pickEnv } from "./exec.ts";
import { readJson } from "./files.ts";
import type { NightState } from "./state.ts";

const MAX_EVENTS = 300;
const PAGE = new URL("./dashboard.html", import.meta.url);

function nightData(runDir: string) {
  const state = readJson<NightState>(join(runDir, "state.json"));
  const settings = readJson<Config>(join(runDir, "settings.json"));
  if (!state || !settings) return null;
  const events = readEvents(join(runDir, "events.jsonl"))
    .slice(-MAX_EVENTS)
    .map(({ time, agent, type, subject, message }) => ({ time, agent, type, subject, message }));
  return { state, limits: settings.budget, events, now: Date.now() };
}

function answer(runDir: string, request: IncomingMessage, response: ServerResponse): void {
  const send = (status: number, type: string, body: string, extra = {}) =>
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
  const data = nightData(runDir);
  if (request.method !== "GET") send(405, "text/plain", "Read only");
  else if (!data) send(503, "text/plain", "The night has not started yet. Reload in a minute.");
  else if (url.pathname === "/api/night") send(200, "application/json", JSON.stringify(data));
  else if (url.pathname === "/api/reasoning") {
    // Only names from the saved state are used in a path.
    const job = data.state.jobs.find((item) => item.id === url.searchParams.get("job"));
    const number = Number(url.searchParams.get("try"));
    if (!job || !Number.isInteger(number) || number < 1 || number > job.tries) {
      send(404, "text/plain", "Not found");
      return;
    }
    const dir = join(runDir, "jobs", job.id, `try-${number}`);
    const decision = readJson(join(dir, "decision.json"));
    const steps = readJson(join(dir, "reasoning.json"));
    send(200, "application/json", JSON.stringify({ decision, steps }));
  } else if (url.pathname === "/") {
    const nonce = randomBytes(16).toString("base64");
    const inline = JSON.stringify(data).replaceAll("<", "\\u003c");
    const page = readFileSync(PAGE, "utf8")
      .replaceAll("NONCE", nonce)
      .replace('"DATA"', () => inline);
    const policy = `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`;
    send(200, "text/html; charset=utf-8", page, { "content-security-policy": policy });
  } else send(404, "text/plain", "Not found");
}

export interface Dashboard {
  url: string;
  server: Server;
}

/** Shows one night. It only reads files, and only this computer can reach it. */
export async function startDashboard(runDir: string, port: number): Promise<Dashboard> {
  const server = createServer((request, response) => {
    try {
      answer(runDir, request, response);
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
