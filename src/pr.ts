import type { Job } from "./jobs.ts";
import { ruleName } from "./messages.ts";
import type { Plan } from "./planner.ts";
import { oneLine } from "./redact.ts";
import type { Decision } from "./tirion.ts";

/** Text from models and code can't tag people, close issues, add links or HTML on GitHub. */
export function plainMarkdown(text: string): string {
  return oneLine(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll("@", "@\u200b")
    .replaceAll("#", "#\u200b")
    .replaceAll("://", ":\u200b//")
    .replaceAll("](", "]\u200b(");
}

export const prTitle = (job: Job): string =>
  oneLine(`fix: ${ruleName(job.rule)} in ${job.path}`).slice(0, 200);

export function prBody(input: {
  job: Job;
  plan: Plan;
  decision: Decision | null;
  review: string;
  project: string;
}): string {
  const { job, plan, decision, review, project } = input;
  const link = (key: string) =>
    `https://sonarcloud.io/project/issues?id=${encodeURIComponent(project)}&open=${encodeURIComponent(key)}`;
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
      (i) => `- [line ${i.line ?? 1}](${link(i.key)}): ${plainMarkdown(i.message)}`,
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
    "Made by Debt Crew. Tirion wrote the change.",
    "",
  ].join("\n");
}
