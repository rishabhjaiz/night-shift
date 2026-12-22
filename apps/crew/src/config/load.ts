import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { parse } from "yaml";
import { QUALITIES, SEVERITIES } from "../domain/issue.ts";
import { type Config, ConfigError } from "./config.ts";
import { durationMs } from "./duration.ts";
import { Section } from "./section.ts";

const DURATION = /^[1-9]\d{0,3}[hm]$/;
const DURATION_HINT = "must look like 7h or 90m";
const DEFAULT_IMAGE = "node:24-bookworm";

export function parseConfig(source: string): Config {
  let raw: unknown;
  try {
    raw = parse(source);
  } catch (error) {
    throw new ConfigError(`Not valid YAML: ${(error as Error).message.split("\n")[0]}`);
  }
  const root = new Section(raw, "");

  const target = root.section("target");
  const issues = root.section("issues");
  const budget = root.section("budget");
  const config: Config = {
    target: {
      repo: target.text("repo", /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, "must look like owner/name"),
      sonarProject: target.text("sonar_project", /^[\w.:-]+$/, "must be a SonarQube project key"),
      image: target.has("image")
        ? target.text("image", /^[\w./:@-]+$/, "must be a Docker image")
        : DEFAULT_IMAGE,
      install: target.text("install"),
      test: target.text("test"),
      lint: target.text("lint"),
    },
    issues: {
      softwareQuality: issues.list("software_quality", QUALITIES),
      severity: issues.list("severity", SEVERITIES),
      rules: issues.list("rules"),
      tags: issues.list("tags"),
      languages: issues.list("languages"),
      skipPaths: issues.list("skip_paths"),
    },
    merge: root.choice("merge", ["never", "when_green"], "never"),
    maxRepairTries: root.number("max_repair_tries", { min: 0, max: 5, whole: true }),
    stopAfterMs: durationMs(root.text("stop_after", DURATION, DURATION_HINT)),
    budget: {
      omegaUsd: budget.number("omega_usd", { min: 0.01, max: 1000, whole: false }),
      tirionRuns: budget.number("tirion_runs", { min: 1, max: 1000, whole: true }),
    },
  };
  if (root.has("slack")) {
    const slack = root.section("slack");
    config.slack = {
      channel: slack.text("channel", /^[CGD][A-Z0-9]{8,}$/, "must be a channel ID such as C0…"),
      updates: slack.choice("updates", ["every_job", "problems_only", "summary_only"], "every_job"),
    };
    slack.end();
  }
  if (root.has("screenshots")) {
    const shots = root.section("screenshots");
    config.screenshots = {
      everyMs: durationMs(shots.text("every", DURATION, DURATION_HINT)),
      toSlack: shots.choice("to_slack", ["yes", "no"], "no") === "yes",
    };
    shots.end();
  }
  for (const section of [root, target, issues, budget]) section.end();
  return config;
}

/** Reads the settings. The file must be inside `folder`, so an argument can't point anywhere else. */
export function readSettings(
  file: string,
  folder = process.cwd(),
): { path: string; source: string } {
  const root = resolve(folder);
  const path = resolve(root, file);
  if (!path.startsWith(root + sep)) {
    throw new ConfigError("--config: must be a file inside this folder");
  }
  try {
    return { path, source: readFileSync(path, "utf8") };
  } catch {
    throw new ConfigError(`Can't read ${file}. Copy tonight.example.yml to tonight.yml first`);
  }
}

export const loadConfig = (file: string, folder?: string): Config =>
  parseConfig(readSettings(file, folder).source);
