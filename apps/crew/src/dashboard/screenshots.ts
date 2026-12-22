import { existsSync, mkdirSync, rmSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Exec, pickEnv } from "../platform/exec.ts";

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
  const profile = await mkdtemp(join(tmpdir(), "nocturnal-workers-browser-"));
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
