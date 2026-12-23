import { parseArgs } from "node:util";
import { ConfigError } from "../config/config.ts";

const USAGE = `Usage: npm run crew -- [option] [--no-slack] [--config tonight.yml]

  (no option)    The night. Opens pull requests, and merges if your settings say so.
                 With SLACK_APP_TOKEN in .env, it also answers /crew commands in Slack.
  --no-slack     Send nothing to Slack, and answer no commands there.
  --resume       Go on with the last night after a crash or a stop.
  --preview      Show the issues and jobs that match your filters. Changes nothing.
  --one          Fix one job on this computer. Pushes nothing.
  --dashboard    Show open issues, saved nights and morning briefs in your browser.
  --site         Write the dashboard as plain files to dist/site, for any web server.
  --add-runs     Check finished nights for secrets, and get them ready for a git commit.
  --slack-test   Send one test message to your Slack channel.
  --slack-bot    Answer /crew commands in your Slack channel, until you stop it.`;

export function readArgs(args = process.argv.slice(2)) {
  const flag = { type: "boolean", default: false } as const;
  try {
    const { values } = parseArgs({
      args,
      options: {
        preview: flag,
        one: flag,
        resume: flag,
        dashboard: flag,
        site: flag,
        "add-runs": flag,
        "slack-test": flag,
        "slack-bot": flag,
        "no-slack": flag,
        help: flag,
        config: { type: "string", default: "tonight.yml" },
      },
    });
    const { config, help, "no-slack": noSlack, ...modes } = values;
    const chosen = Object.entries(modes).flatMap(([name, on]) => (on ? [name] : []));
    if (help || chosen.length > 1) throw new ConfigError(USAGE);
    return { mode: chosen[0] ?? "night", config, useSlack: !noSlack };
  } catch (error) {
    if (error instanceof ConfigError) throw error;
    throw new ConfigError(`${(error as Error).message}\n\n${USAGE}`);
  }
}
