import { type Config, ConfigError } from "../config/config.ts";
import { editSetting, readSetting } from "../config/edit.ts";
import { loadConfig, parseConfig, readSettings } from "../config/load.ts";
import { leftAlone, type NightNow } from "../domain/night.ts";
import { GitHub, type OpenPr } from "../integrations/github.ts";
import {
  type SlackAnswer,
  type SlackCommand,
  SlackCommands,
} from "../integrations/slack-commands.ts";
import { crewPrs, findWork, type Work } from "../night/open-prs.ts";
import { createRedactor, oneLine, type Redact, redactDeep } from "../platform/redact.ts";
import {
  changedAnswer,
  helpAnswer,
  issuesAnswer,
  problemAnswer,
  prsAnswer,
  sameAnswer,
  settingAnswer,
  settingsAnswer,
  startAnswer,
  statusAnswer,
  stopAnswer,
} from "../reporting/slack-answers.ts";
import { SafeFiles } from "../storage/files.ts";
import { askToStop } from "../storage/stop-request.ts";
import { gitHubToken, needEnv, sonarClient } from "./credentials.ts";
import { newestNight } from "./run-folders.ts";

export interface BotDeps {
  file: string;
  folder: string;
  /** The only channel the bot listens to. */
  channel: string;
  redact: Redact;
  prs: (config: Config) => Promise<OpenPr[]>;
  work: (config: Config, prs: OpenPr[] | null, known: Set<string>) => Promise<Work>;
  night: () => NightNow | null;
  stop: (runDir: string) => void;
}

const RESTART =
  "If the crew's code was just updated, restart this bot: `npm run slack:bot`, or the night it runs with";

/** Answers one command. What goes wrong is part of the answer. */
export async function answerCommand(command: SlackCommand, deps: BotDeps): Promise<SlackAnswer> {
  if (command.channel !== deps.channel) {
    return { text: `I only listen in the crew's own channel, <#${deps.channel}>.` };
  }
  try {
    return redactDeep(await answer(command, deps), deps.redact) as SlackAnswer;
  } catch (error) {
    // Our own mistakes look like this. A setting or a service that fails says what to do itself.
    const hint = error instanceof TypeError && !error.cause ? RESTART : "";
    return problemAnswer(deps.redact((error as Error).message), hint);
  }
}

function readConfig({ file, folder }: BotDeps): Config {
  const { source } = readSettings(file, folder);
  try {
    return parseConfig(source);
  } catch (error) {
    throw new ConfigError(`${file} has a mistake in it. ${(error as Error).message}`);
  }
}

const isRunning = (deps: BotDeps): boolean => deps.night()?.running === true;

async function answer({ text, user }: SlackCommand, deps: BotDeps): Promise<SlackAnswer> {
  const [word = "", ...rest] = text.trim().split(/\s+/);
  switch (word.toLowerCase()) {
    case "status":
      return statusAnswer(deps.night());
    case "prs":
    case "pr": {
      const config = readConfig(deps);
      return prsAnswer(config.target.repo, await deps.prs(config));
    }
    case "issues": {
      const config = readConfig(deps);
      const prs = await deps.prs(config).catch(() => null);
      const last = deps.night()?.state;
      const known = last ? leftAlone(last) : new Set<string>();
      return issuesAnswer(await deps.work(config, prs, known));
    }
    case "settings":
      return settingsAnswer(deps.file, readConfig(deps), isRunning(deps));
    case "set":
      return change(rest.join(" "), user, deps);
    case "stop": {
      const night = deps.night();
      const { ask, ...message } = stopAnswer(night, user);
      if (ask && night) deps.stop(night.runDir);
      return { ...message, forAll: ask };
    }
    case "start":
    case "resume":
      return startAnswer(deps.night());
    case "":
    case "help":
      return helpAnswer();
    default:
      return helpAnswer(text.trim());
  }
}

/** Takes `merge never`, `merge: never` and `merge=never`. */
function change(text: string, user: string, deps: BotDeps): SlackAnswer {
  const { file, folder, redact } = deps;
  const [, name = "", value = ""] = /^([^\s:=]*)[\s:=]*(.*)$/.exec(text) ?? [];
  if (!name) return settingsAnswer(file, readConfig(deps), isRunning(deps));
  const { path, source } = readSettings(file, folder);
  if (!value) return settingAnswer(readSetting(source, name));
  const edit = editSetting(source, name, value);
  if (edit.before === edit.after) return sameAnswer(edit);
  if (redact(edit.source) !== edit.source) {
    throw new ConfigError(`${file} has a secret or a private path in it. Change it by hand`);
  }
  new SafeFiles(redact).text(path, edit.source);
  return { ...changedAnswer(edit, user, isRunning(deps)), forAll: true };
}

export async function runSlackBot(file: string): Promise<void> {
  const { slack } = loadConfig(file);
  if (!slack) throw new ConfigError(`There is no slack section in ${file}`);
  // Made new each time, because the GitHub token is only known after the first use.
  const redact: Redact = (text) => createRedactor()(text);
  const say = (line: string) => console.log(oneLine(redact(line)));
  const deps: BotDeps = {
    file,
    folder: process.cwd(),
    channel: slack.channel,
    redact,
    prs: async ({ target }) => crewPrs(new GitHub(await gitHubToken(), target.repo)),
    work: (config, prs, known) => findWork(config, sonarClient(), prs, known),
    night: newestNight,
    stop: askToStop,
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
