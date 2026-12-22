import type { Lane, OpenRule, RunJob, Segment } from "@nocturnal-workers/contract";
import { issuesIn } from "./issues.ts";

export interface Bar {
  rule: OpenRule;
  issues: number;
  /** Of the highest bar, from 0 to 1. */
  share: number;
}

/** The rules with the most issues, and the average over all rules. */
export function ruleBars(rules: OpenRule[], most: number): { bars: Bar[]; average: number } {
  const all = rules
    .map((rule) => ({ rule, issues: issuesIn(rule.files) }))
    .sort((a, b) => b.issues - a.issues);
  const highest = all[0]?.issues ?? 0;
  const sum = all.reduce((total, { issues }) => total + issues, 0);
  return {
    bars: all.slice(0, most).map((bar) => ({ ...bar, share: bar.issues / highest })),
    average: all.length > 0 ? sum / all.length : 0,
  };
}

export interface Tries {
  first: number;
  later: number;
  failed: number;
  total: number;
}

const FIXED = new Set<RunJob["outcome"]>(["closed", "merged", "ready", "fixed"]);

/** How many jobs passed every check on the first try, on a later one, or never. */
export function countTries(jobs: RunJob[]): Tries {
  const tried = jobs.filter(({ tries, outcome }) => tries > 0 && outcome !== null);
  const fixed = tried.filter(({ outcome }) => FIXED.has(outcome));
  const first = fixed.filter(({ tries }) => tries === 1).length;
  return {
    first,
    later: fixed.length - first,
    failed: tried.length - fixed.length,
    total: tried.length,
  };
}

export const LANES: [Lane, string][] = [
  ["planner", "Planner"],
  ["tirion", "Tirion"],
  ["checks", "Checks"],
  ["reviewer", "Reviewer"],
  ["skeptic", "Skeptic"],
  ["gate", "SonarQube"],
];

export interface Slot {
  from: number;
  to: number;
  /** How much of this time the agent worked, from 0 to 1. */
  busy: number;
}

/** The run cut into equal pieces of time, for each agent. */
export function activity(
  segments: Segment[],
  start: number,
  end: number,
  pieces: number,
): { lane: Lane; name: string; slots: Slot[] }[] {
  const length = Math.max(1, end - start) / pieces;
  return LANES.map(([lane, name]) => ({
    lane,
    name,
    slots: Array.from({ length: pieces }, (_, i) => {
      const from = start + i * length;
      const to = from + length;
      const work = segments
        .filter((segment) => segment.lane === lane)
        .reduce((sum, s) => sum + Math.max(0, Math.min(to, s.to) - Math.max(from, s.from)), 0);
      return { from, to, busy: Math.min(1, work / length) };
    }),
  }));
}
