import type { Lane, Run, RunJob, Segment } from "@nocturnal-workers/contract";
import { firstSentence, shorten } from "./format.ts";
import { inPrint, isDone, isReady, needsYou } from "./paper.ts";

/** What stands on one page of the full newspaper. */
export type Sheet =
  | { kind: "front" | "hours" | "crew" | "orders" | "back" }
  | {
      kind: "fixed" | "wanted" | "ready";
      jobs: RunJob[];
      part: number;
      parts: number;
    };

/** Longer texts are cut, so that one job cannot fill a page. */
export const LONGEST = 320;
const SMALLEST = 0.8;
const BIGGEST = 1.3;

/** The Reviewer's reason for saying yes, if it gave one. */
export function reviewOf(job: RunJob, segments: Segment[]): string | null {
  const yes = segments.findLast(
    ({ job: id, lane, refused }) => id === job.id && lane === "reviewer" && !refused,
  );
  const words = yes?.message.replace(/^approved: ?/, "") ?? "";
  return words && words !== "approved" ? shorten(firstSentence(inPrint(words)), LONGEST) : null;
}

/** Lines of short news that the front page has room for, next to its other texts. */
const FRONT_LINES = 30;

export interface Teaser {
  job: RunJob;
  /** The first sentence of the reason. */
  text: string;
  /** The page with the whole story, counted from 1. */
  page: number;
}

/** Short news for the front page, what was fixed first. Never more than it has room for. */
export function teasersOf(plan: Sheet[]): Teaser[] {
  const all = (["fixed", "wanted"] as const).flatMap((kind) =>
    plan.flatMap((sheet, place) =>
      sheet.kind === kind
        ? sheet.jobs.map((job) => ({
            job,
            text: shorten(firstSentence(inPrint(job.why)), LONGEST),
            page: place + 1,
          }))
        : [],
    ),
  );
  let lines = 0;
  const end = all.findIndex(({ text }) => {
    lines += 4 + Math.ceil(text.length / 27);
    return lines > FRONT_LINES;
  });
  return end < 0 ? all : all.slice(0, end);
}

/** Splits jobs over as few pages as they fit on, so that no page is nearly empty. */
export function share(jobs: RunJob[], linesOf: (job: RunJob) => number, room: number): RunJob[][] {
  const total = jobs.reduce((sum, job) => sum + linesOf(job), 0);
  const goal = total / Math.max(1, Math.ceil(total / room));
  const pages: RunJob[][] = [];
  let lines = 0;
  for (const job of jobs) {
    const page = pages.at(-1);
    const more = linesOf(job);
    if (!page || lines >= goal || lines + more > room) {
      pages.push([job]);
      lines = more;
    } else {
      page.push(job);
      lines += more;
    }
  }
  return pages;
}

/** The pages of one night. Always an even number, because paper has two sides. */
export function planEdition({ details }: Run): Sheet[] {
  const { jobs, segments } = details;
  const lines = (letters: number, width: number) => Math.ceil(Math.min(letters, LONGEST) / width);
  const section = (
    kind: "fixed" | "wanted" | "ready",
    wanted: (job: RunJob) => boolean,
    linesOf: (job: RunJob) => number,
    room: number,
  ): Sheet[] =>
    share(jobs.filter(wanted), linesOf, room).map((part, place, all) => ({
      kind,
      jobs: part,
      part: place + 1,
      parts: all.length,
    }));

  const sheets: Sheet[] = [
    { kind: "front" },
    { kind: "hours" },
    { kind: "crew" },
    ...section(
      "fixed",
      isDone,
      (job) => 6 + lines(job.why.length, 27) + lines(reviewOf(job, segments)?.length ?? 0, 27),
      100,
    ),
    ...section("wanted", needsYou, (job) => 6 + lines(job.why.length, 27), 104),
    ...section("ready", isReady, () => 1, 22),
    { kind: "back" },
  ];
  // The settings of the night fill the paper up.
  if (sheets.length % 2 === 1) sheets.splice(-1, 0, { kind: "orders" });
  return sheets;
}

/** The biggest size of type that fits, or the smallest one if none does. */
export function biggestFit(fits: (size: number) => boolean): number {
  if (fits(BIGGEST)) return BIGGEST;
  let good = SMALLEST;
  let bad = BIGGEST;
  while (bad - good > 0.01) {
    const middle = (good + bad) / 2;
    if (fits(middle)) good = middle;
    else bad = middle;
  }
  return good;
}

export interface Hour {
  from: number;
  fixed: RunJob[];
  ready: RunJob[];
  left: RunJob[];
}

const HOUR = 3_600_000;

/** What was finished in each hour since the start. A job counts when its last step ends. */
export function hoursOf({ summary, details }: Run): Hour[] {
  const hours = new Map<number, Hour>();
  for (const job of details.jobs) {
    const ends = details.segments.filter(({ job: id }) => id === job.id).map(({ to }) => to);
    if (ends.length === 0) continue;
    const place = Math.max(0, Math.floor((Math.max(...ends) - summary.startedAt) / HOUR));
    const from = summary.startedAt + place * HOUR;
    const hour = hours.get(place) ?? { from, fixed: [], ready: [], left: [] };
    if (isDone(job)) hour.fixed.push(job);
    else if (isReady(job)) hour.ready.push(job);
    else if (needsYou(job)) hour.left.push(job);
    else continue;
    hours.set(place, hour);
  }
  return [...hours.values()].sort((a, b) => a.from - b.from);
}

export interface Shift {
  lane: Lane;
  times: number;
  ms: number;
  refused: number;
}

const LANES: Lane[] = ["planner", "tirion", "checks", "reviewer", "skeptic", "gate"];

/** How often and how long each of the crew worked. Only who did. */
export function rosterOf(segments: Segment[]): Shift[] {
  return LANES.map((lane) => {
    const own = segments.filter((segment) => segment.lane === lane);
    return {
      lane,
      times: own.length,
      ms: own.reduce((sum, { from, to }) => sum + to - from, 0),
      refused: own.filter(({ refused }) => refused).length,
    };
  }).filter(({ times }) => times > 0);
}

export interface RuleScore {
  rule: string;
  fixed: number;
  ready: number;
  left: number;
}

/** What became of the issues of each rule, the biggest rule first. */
export function scoresOf(jobs: RunJob[]): RuleScore[] {
  const scores = new Map<string, RuleScore>();
  for (const job of jobs) {
    const score = scores.get(job.rule) ?? { rule: job.rule, fixed: 0, ready: 0, left: 0 };
    if (isDone(job)) score.fixed += job.issues.length;
    else if (isReady(job)) score.ready += job.issues.length;
    else if (needsYou(job)) score.left += job.issues.length;
    else continue;
    scores.set(job.rule, score);
  }
  const all = ({ fixed, ready, left }: RuleScore) => fixed + ready + left;
  return [...scores.values()].sort((a, b) => all(b) - all(a));
}
