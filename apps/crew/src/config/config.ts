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
