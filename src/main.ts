import { parseArgs } from "node:util";
import { ConfigError, loadConfig } from "./config.ts";
import { loadQueue, previewText } from "./preview.ts";
import { createRedactor } from "./redact.ts";
import { SonarClient } from "./sonar.ts";

const USAGE = `Usage: npm run crew -- --preview [--config tonight.yml]

  --preview   Show the issues and jobs that match your filters. Changes nothing.`;

function readArgs() {
  try {
    return parseArgs({
      options: {
        preview: { type: "boolean", default: false },
        config: { type: "string", default: "tonight.yml" },
      },
    }).values;
  } catch (error) {
    throw new ConfigError(`${(error as Error).message}\n\n${USAGE}`);
  }
}

function needEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new ConfigError(`${name} is missing in .env`);
  return value;
}

async function main(): Promise<void> {
  const args = readArgs();
  if (!args.preview) throw new ConfigError(USAGE);
  const config = loadConfig(args.config);
  const sonar = new SonarClient(needEnv("SONAR_TOKEN"));
  console.log(previewText(config, await loadQueue(config, sonar)));
}

try {
  await main();
} catch (error) {
  console.error(createRedactor()((error as Error).message));
  process.exitCode = error instanceof ConfigError ? 2 : 1;
}
