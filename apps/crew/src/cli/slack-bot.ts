import { type Config, ConfigError } from "../config/config.ts";
import { EDITABLE_NAMES, editSetting } from "../config/edit.ts";
import { loadConfig, parseConfig, readSettings } from "../config/load.ts";
import type { NightState } from "../domain/night.ts";
import {
  type SlackAnswer,
  type SlackCommand,
  SlackCommands,
} from "../integrations/slack-commands.ts";
import { loadQueue, type Queue } from "../night/queue.ts";
import { createRedactor, oneLine, type Redact } from "../platform/redact.ts";
import {
  changedAnswer,
  helpAnswer,
  issuesAnswer,
  settingsAnswer,
  statusAnswer,
} from "../reporting/slack-answers.ts";
import { escapeSlack } from "../reporting/slack-markup.ts";
import { SafeFiles } from "../storage/files.ts";
import { needEnv, sonarClient } from "./credentials.ts";
import { newestNight } from "./run-folders.ts";

export interface BotDeps {
  file: string;
  folder: string;
  /** The only channel the bot listens to. */
  channel: string;
  redact: Redact;
  queue: (config: Config) => Promise<Queue>;
  night: () => { state: NightState; running: boolean } | null;
}

/** Answers one command. What goes wrong is part of the answer. */
export async function answerCommand(command: SlackCommand, deps: BotDeps): Promise<SlackAnswer> {
  if (command.channel !== deps.channel) {
    return { text: "I only listen in the crew's own channel." };
  }
  try {
    const { text, forAll } = await answer(command, deps);
    return { text: deps.redact(text), ...(forAll ? { forAll } : {}) };
  } catch (error) {
    return { text: `That didn't work. ${escapeSlack(deps.redact((error as Error).message))}` };
  }
}

async function answer({ text, user }: SlackCommand, deps: BotDeps): Promise<SlackAnswer> {
  const { file, folder } = deps;
  const [what = "", name = "", ...rest] = text.trim().split(/\s+/);
  if (what === "status") {
    const night = deps.night();
    return { text: statusAnswer(night?.state ?? null, night?.running === true) };
  }
  if (what === "settings") {
    return { text: settingsAnswer(file, readSettings(file, folder).source) };
  }
  if (what === "issues") {
    const { total, jobs } = await deps.queue(parseConfig(readSettings(file, folder).source));
    return { text: issuesAnswer(total, jobs) };
  }
  if (what === "set" && name) {
    const { path, source } = readSettings(file, folder);
    const edit = editSetting(source, name.replace(/[:=]$/, ""), rest.join(" "));
    if (deps.redact(edit.source) !== edit.source) {
      throw new ConfigError(`${file} has a secret or a private path in it. Change it by hand`);
    }
    new SafeFiles(deps.redact).text(path, edit.source);
    const running = deps.night()?.running === true;
    return { text: changedAnswer({ ...edit, user, running }), forAll: true };
  }
  return { text: helpAnswer(EDITABLE_NAMES) };
}

export async function runSlackBot(file: string): Promise<void> {
  const { slack } = loadConfig(file);
  if (!slack) throw new ConfigError(`There is no slack section in ${file}`);
  const redact = createRedactor();
  const say = (line: string) => console.log(oneLine(redact(line)));
  const deps: BotDeps = {
    file,
    folder: process.cwd(),
    channel: slack.channel,
    redact,
    queue: (config) => loadQueue(config, sonarClient()),
    night: newestNight,
  };
  await new SlackCommands({
    appToken: needEnv("SLACK_APP_TOKEN"),
    answer: (command) => {
      say(`${command.user}: ${command.text || "help"}`);
      return answerCommand(command, deps);
    },
    onProblem: say,
    onReady: () => say("Listening. Type /crew in your Slack channel. Stop with Ctrl+C"),
  }).listen();
}
