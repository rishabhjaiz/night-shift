import { type Config, ConfigError } from "../config/config.ts";
import { SlackClient } from "../integrations/slack.ts";
import { SonarClient } from "../integrations/sonar.ts";
import { exec, mustRun, pickEnv } from "../platform/exec.ts";

export function needEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new ConfigError(`${name} is missing in .env`);
  return value;
}

export const sonarClient = (): SonarClient => new SonarClient(needEnv("SONAR_TOKEN"));

export const slackClient = (config: Config): SlackClient | null =>
  config.slack ? new SlackClient(needEnv("SLACK_BOT_TOKEN"), config.slack.channel) : null;

export async function gitHubToken(): Promise<string> {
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
