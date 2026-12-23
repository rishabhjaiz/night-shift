import type { Run, RunDetails, RunJob } from "@nocturnal-workers/contract";
import { count } from "./format.ts";

export const needsYou = ({ outcome }: RunJob): boolean =>
  outcome === "needs-you" || outcome === "error";
/** Left out, because of an open pull request of an earlier night. */
export const hasPr = ({ outcome }: RunJob): boolean => outcome === "has-pr";
/** Left out, because an earlier night decided so and the code is still the same. */
export const isLeftAlone = ({ outcome }: RunJob): boolean => outcome === "left-alone";
export const isReady = ({ outcome }: RunJob): boolean => outcome === "ready";
export const isDone = ({ outcome }: RunJob): boolean =>
  outcome === "closed" || outcome === "merged" || outcome === "fixed";

export const issuesIn = (jobs: RunJob[]): number =>
  jobs.reduce((sum, { issues }) => sum + issues.length, 0);

/** Code marks and long paths don't belong in print. A file keeps its name. */
export const inPrint = (text: string): string =>
  text
    .replace(/`+([^`]+)`+/g, "“$1”")
    .split(" ")
    .map((word) =>
      /^(?:[\w.-]+\/)+[\w.-]+\.\w+$/.test(word) ? word.slice(word.lastIndexOf("/") + 1) : word,
    )
    .join(" ");

/** When the crew stopped merging, because `main` broke after a merge. Null when it never did. */
export function mergingStoppedAt({ events }: Pick<RunDetails, "events">): number | null {
  const stop = events.find(({ message }) => message.startsWith("No more merges tonight"));
  return stop ? Date.parse(stop.time) : null;
}

/** The biggest line of the front page. Only facts, so code writes it and no model. */
export function bannerOf({ summary, details }: Run): string {
  const ready = issuesIn(details.jobs.filter(isReady));
  const left = issuesIn(details.jobs.filter(needsYou));
  const stopped = mergingStoppedAt(details) !== null;
  if (summary.fixed > 0) {
    const fixes = `Crew fixes ${count(summary.fixed, "issue")}`;
    return stopped ? `${fixes}, then stops its own merging` : fixes;
  }
  if (ready > 0) return `Fixes for ${count(ready, "issue")} wait for your yes`;
  if (left > 0) return `Crew leaves ${count(left, "issue")} for a person`;
  return "Nothing was fixed";
}

/** What was done at one moment of the night, counted in issues. */
export interface Progress {
  at: number;
  fixed: number;
  ready: number;
}

/** How the work grew. A job counts from the end of its last step. */
export function progressOf({ jobs, segments }: Pick<RunDetails, "jobs" | "segments">): Progress[] {
  const ends = jobs
    .filter((job) => isDone(job) || isReady(job))
    .flatMap((job) => {
      const steps = segments.filter((segment) => segment.job === job.id);
      return steps.length > 0 ? [{ job, at: Math.max(...steps.map(({ to }) => to)) }] : [];
    })
    .sort((a, b) => a.at - b.at);
  let fixed = 0;
  let ready = 0;
  return ends.map(({ job, at }) => {
    if (isDone(job)) fixed += job.issues.length;
    else ready += job.issues.length;
    return { at, fixed, ready };
  });
}
