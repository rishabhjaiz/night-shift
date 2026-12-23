import { basename, join } from "node:path";
import { ConfigError } from "../config/config.ts";
import { loadConfig } from "../config/load.ts";
import { startDashboard } from "../dashboard/server.ts";
import { writeSite } from "../dashboard/site.ts";
import type { NightState } from "../domain/night.ts";
import { loadQueue } from "../night/queue.ts";
import { exec, stopAll } from "../platform/exec.ts";
import { createRedactor } from "../platform/redact.ts";
import { summaryMessage } from "../reporting/slack-messages.ts";
import { readJson } from "../storage/files.ts";
import { addRuns, sharedRuns } from "./add-runs.ts";
import { readArgs } from "./args.ts";
import { slackClient, sonarClient } from "./credentials.ts";
import { followParent } from "./helper.ts";
import { runNight } from "./night.ts";
import { openIssues } from "./open-issues.ts";
import { previewText } from "./preview.ts";
import { findRun, lastRun, RUNS } from "./run-folders.ts";
import { runSlackBot } from "./slack-bot.ts";

/** Another port than a running night uses, so both can be open. */
const SAVED_RUNS_PORT = 4311;
const SITE = "dist/site";

let nightStarted = false;

async function main(): Promise<void> {
  const { mode, config: configFile, useSlack } = readArgs();
  if (mode === "preview") {
    const config = loadConfig(configFile);
    const sonar = sonarClient();
    console.log(previewText(config, await loadQueue(config, sonar)));
  } else if (mode === "slack-test") {
    const slack = slackClient(loadConfig(configFile));
    if (!slack) throw new ConfigError(`There is no slack section in ${configFile}`);
    const run = findRun(() => true);
    const last = run === null ? null : readJson<NightState>(join(run, "state.json"));
    const hello = { text: "Nocturnal Workers can write here. This is a test.", blocks: [] };
    // The report of the last night shows how it will look.
    await slack.post(last?.words ? summaryMessage(last, last.words) : hello);
    console.log("Sent. Look at your channel.");
  } else if (mode === "slack-bot") {
    await runSlackBot((await followParent()) ?? configFile);
  } else if (mode === "dashboard") {
    const run = findRun(() => true);
    const { url } = await startDashboard({
      root: RUNS,
      current: run && basename(run),
      port: SAVED_RUNS_PORT,
      issues: openIssues(() => loadConfig(configFile)),
    });
    console.log(`Dashboard: ${url}\nStop with Ctrl+C`);
  } else if (mode === "site") {
    const issues = openIssues(() => loadConfig(configFile));
    const shared = await sharedRuns(RUNS, exec);
    const names = await writeSite({ root: RUNS, names: shared, out: SITE, issues });
    console.log(`Written to ${SITE}, with ${names.length} nights:\n${names.join("\n")}`);
  } else if (mode === "add-runs") {
    lastRun((state) => state.endedAt !== null);
    const names = await addRuns(RUNS, createRedactor(), exec);
    console.log(`Checked and ready to commit:\n${names.join("\n")}`);
  } else {
    nightStarted = true;
    await runNight(mode, configFile, useSlack);
  }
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
  if (nightStarted && !(error instanceof ConfigError)) console.error("Go on with: npm run resume");
  process.exitCode = error instanceof ConfigError ? 2 : 1;
}
