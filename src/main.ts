import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { ConfigError, loadConfig } from "./config.ts";
import { exec, stopAll } from "./exec.ts";
import { loadQueue, previewText } from "./preview.ts";
import { createRedactor, oneLine } from "./redact.ts";
import { Shift } from "./shift.ts";
import { SonarClient } from "./sonar.ts";
import { checkTools } from "./tirion.ts";

const USAGE = `Usage: npm run crew -- --preview [--config tonight.yml]
       npm run crew -- --one [--config tonight.yml]

  --preview   Show the issues and jobs that match your filters. Changes nothing.
  --one       Fix one job on this computer. Pushes nothing.`;

function readArgs() {
  try {
    return parseArgs({
      options: {
        preview: { type: "boolean", default: false },
        one: { type: "boolean", default: false },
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
  if (args.preview === args.one) throw new ConfigError(USAGE);
  const config = loadConfig(args.config);
  const sonar = new SonarClient(needEnv("SONAR_TOKEN"));
  if (args.preview) {
    console.log(previewText(config, await loadQueue(config, sonar)));
    return;
  }
  needEnv("ANTHROPIC_API_KEY");
  await checkTools(exec);
  const runDir = resolve("runs", new Date().toISOString().replaceAll(/[:.]/g, "-"));
  const onLine = (line: string) => console.log(oneLine(line));
  const shift = new Shift({ config, sonar, redact: createRedactor(), runDir, onLine });
  const result = await shift.runOne();
  if (!result) {
    console.log("\nNo job was suitable for a fix.");
    return;
  }
  const folder = relative(process.cwd(), join(runDir, "jobs", result.job, `try-${result.tries}`));
  console.log(`\n${result.job}: ${result.result}\n${result.why}\n\nFiles: ${folder}`);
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
  process.exitCode = error instanceof ConfigError ? 2 : 1;
}
