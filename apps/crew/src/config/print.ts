import { stringify } from "yaml";
import type { Config } from "./config.ts";
import { durationText } from "./duration.ts";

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
