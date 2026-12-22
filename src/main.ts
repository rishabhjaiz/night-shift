import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type Config, ConfigError, loadConfig } from "./config.ts";
import { findBrowser, startDashboard, takePicture } from "./dashboard.ts";
import { exec, mustRun, pickEnv, stopAll } from "./exec.ts";
import { readJson } from "./files.ts";
import { GitHub } from "./github.ts";
import { countsLine } from "./messages.ts";
import { loadQueue, previewText } from "./preview.ts";
import { createRedactor, oneLine } from "./redact.ts";
import { Shift } from "./shift.ts";
import { SlackClient } from "./slack.ts";
import { SonarClient } from "./sonar.ts";
import type { NightState } from "./state.ts";
import { checkTools } from "./tirion.ts";

const USAGE = `Usage: npm run crew -- [option] [--config tonight.yml]

  (no option)    The night. Opens pull requests, and merges if your settings say so.
  --resume       Go on with the last night after a crash or a stop.
  --preview      Show the issues and jobs that match your filters. Changes nothing.
  --one          Fix one job on this computer. Pushes nothing.
  --dashboard    Show the last night in your browser.
  --slack-test   Send one test message to your Slack channel.`;

const RUNS = "runs";
const PORT = 4310;

function readArgs() {
  const flag = { type: "boolean", default: false } as const;
  try {
    const { values } = parseArgs({
      options: {
        preview: flag,
        one: flag,
        resume: flag,
        dashboard: flag,
        "slack-test": flag,
        help: flag,
        config: { type: "string", default: "tonight.yml" },
      },
    });
    const { config, help, ...modes } = values;
    const chosen = Object.entries(modes).flatMap(([name, on]) => (on ? [name] : []));
    if (help || chosen.length > 1) throw new ConfigError(USAGE);
    return { mode: chosen[0] ?? "night", config };
  } catch (error) {
    if (error instanceof ConfigError) throw error;
    throw new ConfigError(`${(error as Error).message}\n\n${USAGE}`);
  }
}

function needEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new ConfigError(`${name} is missing in .env`);
  return value;
}

function lastRun(wanted: (state: NightState) => boolean): string {
  const names = existsSync(RUNS) ? readdirSync(RUNS).sort().reverse() : [];
  const found = names.find((name) => {
    const state = readJson<NightState>(join(RUNS, name, "state.json"));
    return state !== null && wanted(state);
  });
  if (!found) throw new ConfigError("There is no such night in runs/");
  return resolve(RUNS, found);
}

/** Two crews on one night would do everything twice. */
function claim(runDir: string): void {
  const file = join(runDir, "crew.pid");
  const pid = existsSync(file) ? Number(readFileSync(file, "utf8")) : 0;
  let alive = false;
  try {
    alive = pid > 0 && pid !== process.pid && process.kill(pid, 0);
  } catch {
    // That crew is gone.
  }
  if (alive) throw new ConfigError(`This night is still running, as process ${pid}`);
  writeFileSync(file, String(process.pid));
}

async function gitHubToken(): Promise<string> {
  const fromEnv = process.env.GITHUB_TOKEN;
  if (fromEnv) return fromEnv;
  const env = pickEnv(["PATH", "HOME"]);
  const token = await mustRun(exec, "gh", ["auth", "token"], { env, timeoutMs: 15_000 }).catch(
    () => {
      throw new ConfigError("Sign in with `gh auth login`, or put GITHUB_TOKEN in .env");
    },
  );
  // Here so that the redactor knows it. Programs we start only get the variables they need.
  process.env.GITHUB_TOKEN = token.trim();
  return token.trim();
}

const slackClient = (config: Config): SlackClient | null =>
  config.slack ? new SlackClient(needEnv("SLACK_BOT_TOKEN"), config.slack.channel) : null;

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
  const dashboard = await startDashboard(runDir, PORT)
    .catch(() => startDashboard(runDir, 0))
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
        takePicture(exec, browser, dashboard.url, runDir)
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

async function runNight(mode: string, configFile: string): Promise<void> {
  const resumed = mode === "resume" ? lastRun((state) => state.endedAt === null) : null;
  const local = resumed
    ? readJson<NightState>(join(resumed, "state.json"))?.local === true
    : mode === "one";
  // A night keeps the settings it started with.
  const config = resumed
    ? (readJson<Config>(join(resumed, "settings.json")) as Config)
    : loadConfig(configFile);
  const sonar = new SonarClient(needEnv("SONAR_TOKEN"));
  needEnv("ANTHROPIC_API_KEY");
  const slack = local ? null : slackClient(config);
  const github = local ? null : new GitHub(await gitHubToken(), config.target.repo);
  await checkTools(exec);

  const runDir = resumed ?? resolve(RUNS, new Date().toISOString().replaceAll(/[:.]/g, "-"));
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

async function main(): Promise<void> {
  const { mode, config: configFile } = readArgs();
  if (mode === "preview") {
    const config = loadConfig(configFile);
    const sonar = new SonarClient(needEnv("SONAR_TOKEN"));
    console.log(previewText(config, await loadQueue(config, sonar)));
  } else if (mode === "slack-test") {
    const slack = slackClient(loadConfig(configFile));
    if (!slack) throw new ConfigError(`There is no slack section in ${configFile}`);
    await slack.post("Debt Crew can write here. This is a test.", null);
    console.log("Sent. Look at your channel.");
  } else if (mode === "dashboard") {
    const { url } = await startDashboard(
      lastRun(() => true),
      PORT + 1,
    );
    console.log(`Dashboard: ${url}\nStop with Ctrl+C`);
  } else await runNight(mode, configFile);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    stopAll();
    process.exit(130);
  });
}

try {
  await main();
} catch (error) {
  console.error(createRedactor()((error as Error).message));
  if (!(error instanceof ConfigError)) console.error("Go on with: npm run crew -- --resume");
  process.exitCode = error instanceof ConfigError ? 2 : 1;
}
