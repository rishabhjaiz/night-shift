import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import type { Config } from "../config/config.ts";
import { loadConfig } from "../config/load.ts";
import { findBrowser, takePicture } from "../dashboard/screenshots.ts";
import { startDashboard } from "../dashboard/server.ts";
import type { NightState } from "../domain/night.ts";
import { GitHub } from "../integrations/github.ts";
import { checkTools } from "../integrations/tirion.ts";
import { Shift } from "../night/shift.ts";
import { exec } from "../platform/exec.ts";
import { createRedactor, oneLine } from "../platform/redact.ts";
import { countsLine } from "../reporting/format.ts";
import { readJson } from "../storage/files.ts";
import { gitHubToken, needEnv, slackClient, sonarClient } from "./credentials.ts";
import { openIssues } from "./open-issues.ts";
import { claim, lastRun, newRunFolder } from "./run-folders.ts";

const DASHBOARD_PORT = 4310;

/** Dashboard, pictures and staying awake. None of it may stop the night. */
async function besideTheNight(config: Config, runDir: string, shift: Shift): Promise<() => void> {
  const warn = (what: string, error: unknown) =>
    console.error(createRedactor()(`${what}: ${(error as Error).message}`));
  if (process.platform === "darwin") {
    // Ends together with this process.
    spawn("/usr/bin/caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore" })
      .on("error", (error) => warn("This Mac may fall asleep", error))
      .unref();
  }
  const options = {
    root: dirname(runDir),
    current: basename(runDir),
    issues: openIssues(() => config),
  };
  const dashboard = await startDashboard({ ...options, port: DASHBOARD_PORT })
    .catch(() => startDashboard({ ...options, port: 0 }))
    .catch((error) => warn("No dashboard", error));
  if (!dashboard) return () => {};
  console.log(`Dashboard: ${dashboard.url}\n`);
  let timer: NodeJS.Timeout | undefined;
  if (config.screenshots) {
    const { everyMs, toSlack } = config.screenshots;
    const browser = findBrowser();
    if (!browser) warn("No screenshots", new Error("no Chrome was found"));
    else {
      timer = setInterval(() => {
        takePicture(exec, browser, `${dashboard.url}#runs/${options.current}`, runDir)
          .then((file) => toSlack && shift.sendPicture(file, "The dashboard right now"))
          .catch((error) => warn("No screenshot", error));
      }, everyMs);
    }
  }
  return () => {
    clearInterval(timer);
    dashboard.server.close();
    dashboard.server.closeAllConnections();
  };
}

export async function runNight(mode: string, configFile: string): Promise<void> {
  const resumed = mode === "resume" ? lastRun((state) => state.endedAt === null) : null;
  const local = resumed
    ? readJson<NightState>(join(resumed, "state.json"))?.local === true
    : mode === "one";
  // A night keeps the settings it started with.
  const config = resumed
    ? (readJson<Config>(join(resumed, "settings.json")) as Config)
    : loadConfig(configFile);
  const sonar = sonarClient();
  needEnv("ANTHROPIC_API_KEY");
  const slack = local ? null : slackClient(config);
  const github = local ? null : new GitHub(await gitHubToken(), config.target.repo);
  await checkTools(exec);

  const runDir = resumed ?? newRunFolder();
  await mkdir(runDir, { recursive: true });
  claim(runDir);
  const onLine = (line: string) => console.log(oneLine(line));
  const redact = createRedactor();
  const shift = new Shift({ config, sonar, github, slack, redact, runDir, onLine });
  const finish = await besideTheNight(config, runDir, shift);
  try {
    const state = await shift.work(local);
    console.log(
      `\n${countsLine(state)}\nReport: ${relative(process.cwd(), join(runDir, "report.md"))}`,
    );
  } finally {
    finish();
  }
}
