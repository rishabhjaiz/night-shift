import { ruleName } from "../domain/issue.ts";
import { type Job, placeOf } from "../domain/job.ts";
import type { Decision, Plan } from "../domain/plan.ts";
import { oneLine } from "../platform/redact.ts";
import { plainMarkdown } from "./format.ts";

/** The link to one issue. Also how a later night sees that a pull request takes care of it. */
export const issueLink = (project: string, key: string): string =>
  `https://sonarcloud.io/project/issues?id=${encodeURIComponent(project)}&open=${encodeURIComponent(key)}`;

export const prTitle = (job: Job): string =>
  oneLine(`fix: ${ruleName(job.rule)} in ${placeOf(job.paths)}`).slice(0, 200);

export function prBody(input: {
  job: Job;
  plan: Plan;
  decision: Decision | null;
  review: string;
  project: string;
}): string {
  const { job, plan, decision, review, project } = input;
  const note = decision
    ? [
        `- **Changed:** ${plainMarkdown(decision.changed)}`,
        `- **Why this way:** ${plainMarkdown(decision.why)}`,
        `- **Also considered:** ${plainMarkdown(decision.considered)}`,
        `- **Not sure about:** ${plainMarkdown(decision.unsure)}`,
      ]
    : ["Tirion's note is missing."];
  return [
    plainMarkdown(plan.why),
    "",
    "## SonarQube issues",
    "",
    ...job.issues.map(
      (i) =>
        `- [${plainMarkdown(i.path)}, line ${i.line ?? 1}](${issueLink(project, i.key)}): ${plainMarkdown(i.message)}`,
    ),
    "",
    "## Tirion's note",
    "",
    ...note,
    "",
    "## Checks",
    "",
    "- The tests and the lint passed in Docker.",
    `- Reviewer: ${plainMarkdown(review)}`,
    "- Skeptic: found no case that breaks it.",
    "",
    "Made by Nocturnal Workers. Tirion wrote the change.",
    "",
  ].join("\n");
}
