import { parseArgs } from "node:util";
import { ConfigError } from "../config/config.ts";

const USAGE = `Usage: npm run crew -- [option] [--config tonight.yml]

  (no option)    The night. Opens pull requests, and merges if your settings say so.
  --resume       Go on with the last night after a crash or a stop.
  --preview      Show the issues and jobs that match your filters. Changes nothing.
  --one          Fix one job on this computer. Pushes nothing.
  --dashboard    Show open issues, saved nights and morning briefs in your browser.
  --site         Write the dashboard as plain files to dist/site, for any web server.
  --add-runs     Check finished nights for secrets, and get them ready for a git commit.
  --slack-test   Send one test message to your Slack channel.
  --slack-bot    Answer /crew commands in your Slack channel, until you stop it.`;

export function readArgs() {
  const flag = { type: "boolean", default: false } as const;
  try {
    const { values } = parseArgs({
      options: {
        preview: flag,
        one: flag,
        resume: flag,
        dashboard: flag,
        site: flag,
        "add-runs": flag,
        "slack-test": flag,
        "slack-bot": flag,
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
