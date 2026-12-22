import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { parse, stringify } from "yaml";

export const QUALITIES = ["SECURITY", "RELIABILITY", "MAINTAINABILITY"] as const;
export const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "INFO"] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface Config {
  target: {
    repo: string;
    sonarProject: string;
    /** The Docker image that has the target's language. */
    image: string;
    install: string;
    test: string;
    lint: string;
  };
  issues: {
    softwareQuality: string[];
    severity: string[];
    rules: string[];
    tags: string[];
    languages: string[];
    skipPaths: string[];
  };
  merge: "never" | "when_green";
  maxRepairTries: number;
  stopAfterMs: number;
  budget: { omegaUsd: number; tirionRuns: number };
  slack?: { channel: string; updates: "every_job" | "problems_only" | "summary_only" };
  /** Pictures of the dashboard, taken while the night runs. */
  screenshots?: { everyMs: number; toSlack: boolean };
}

export class ConfigError extends Error {}

const DURATION = /^[1-9]\d{0,3}[hm]$/;
const DURATION_HINT = "must look like 7h or 90m";
const DEFAULT_IMAGE = "node:24-bookworm";
const PLACEHOLDERS = new Set(["OWNER/REPO", "PROJECT_KEY", "C0123456789"]);

/** Reads one YAML mapping. Every key must be asked for, so a typo is never ignored. */
class Section {
  private readonly values: Record<string, unknown>;
  private readonly seen = new Set<string>();
  private readonly name: string;

  constructor(value: unknown, name: string) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new ConfigError(
        name ? `${name}: must be a section with settings` : "The file is empty",
      );
    }
    this.values = value as Record<string, unknown>;
    this.name = name;
  }

  has(key: string): boolean {
    return this.values[key] !== undefined && this.values[key] !== null;
  }

  private path(key: string): string {
    return this.name ? `${this.name}.${key}` : key;
  }

  private read(key: string): unknown {
    this.seen.add(key);
    return this.values[key] ?? undefined;
  }

  section(key: string): Section {
    return new Section(this.read(key), this.path(key));
  }

  text(key: string, pattern = /\S/, hint = "must be text"): string {
    const value = this.read(key);
    if (value === undefined) throw new ConfigError(`${this.path(key)}: is missing`);
    if (typeof value !== "string" || !pattern.test(value)) {
      throw new ConfigError(`${this.path(key)}: ${hint}`);
    }
    if (PLACEHOLDERS.has(value)) {
      throw new ConfigError(`${this.path(key)}: replace the example value "${value}"`);
    }
    return value;
  }

  list(key: string, allowed?: readonly string[]): string[] {
    const value = this.read(key) ?? [];
    if (!Array.isArray(value) || !value.every((v) => typeof v === "string" && v !== "")) {
      throw new ConfigError(`${this.path(key)}: must be a list of names`);
    }
    for (const item of value) {
      if (allowed && !allowed.includes(item)) {
        throw new ConfigError(`${this.path(key)}: "${item}" is not one of ${allowed.join(", ")}`);
      }
      if (!allowed && key !== "skip_paths" && item.includes(",")) {
        throw new ConfigError(`${this.path(key)}: "${item}" must not contain a comma`);
      }
    }
    return value;
  }

  choice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
    const value = this.read(key) ?? fallback;
    if (!allowed.includes(value as T)) {
      throw new ConfigError(`${this.path(key)}: must be one of ${allowed.join(", ")}`);
    }
    return value as T;
  }

  number(key: string, rule: { min: number; max: number; whole: boolean }): number {
    const value = this.read(key);
    const valid =
      typeof value === "number" &&
      value >= rule.min &&
      value <= rule.max &&
      (!rule.whole || Number.isInteger(value));
    if (!valid) {
      const kind = rule.whole ? "a whole number" : "a number";
      throw new ConfigError(`${this.path(key)}: must be ${kind} from ${rule.min} to ${rule.max}`);
    }
    return value;
  }

  end(): void {
    const unknown = Object.keys(this.values).find((key) => !this.seen.has(key));
    if (unknown !== undefined)
      throw new ConfigError(`${this.path(unknown)}: is not a known setting`);
  }
}

function durationMs(text: string): number {
  const minutes = Number.parseInt(text, 10) * (text.endsWith("h") ? 60 : 1);
  return minutes * 60_000;
}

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

function durationText(ms: number): string {
  const minutes = ms / 60_000;
  return minutes % 60 === 0 ? `${minutes / 60}h` : `${minutes}m`;
}

/** The settings as a tonight.yml again. Reading it gives the same settings. */
export function configText(config: Config): string {
  const { target, issues, budget, slack, screenshots } = config;
  const sections = [
    {
      target: {
        repo: target.repo,
        sonar_project: target.sonarProject,
        image: target.image,
        install: target.install,
        test: target.test,
        lint: target.lint,
      },
    },
    {
      issues: {
        software_quality: issues.softwareQuality,
        severity: issues.severity,
        rules: issues.rules,
        tags: issues.tags,
        languages: issues.languages,
        skip_paths: issues.skipPaths,
      },
    },
    {
      merge: config.merge,
      max_repair_tries: config.maxRepairTries,
      stop_after: durationText(config.stopAfterMs),
    },
    { budget: { omega_usd: budget.omegaUsd, tirion_runs: budget.tirionRuns } },
    ...(slack ? [{ slack }] : []),
    ...(screenshots
      ? [
          {
            screenshots: {
              every: durationText(screenshots.everyMs),
              to_slack: screenshots.toSlack ? "yes" : "no",
            },
          },
        ]
      : []),
  ];
  return sections.map((section) => stringify(section, { lineWidth: 0 })).join("\n");
}

/** Reads the settings. The file must be inside `folder`, so an argument can't point anywhere else. */
export function loadConfig(file: string, folder = process.cwd()): Config {
  const root = resolve(folder);
  const path = resolve(root, file);
  if (!path.startsWith(root + sep)) {
    throw new ConfigError("--config: must be a file inside this folder");
  }
  let source: string;
  try {
    source = readFileSync(path, "utf8");
  } catch {
    throw new ConfigError(`Can't read ${file}. Copy tonight.example.yml to tonight.yml first`);
  }
  return parseConfig(source);
}
