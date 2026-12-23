import assert from "node:assert/strict";
import { test } from "node:test";
import type { Lane, Outcome, Run, RunJob, Segment } from "@nocturnal-workers/contract";
import { bend, ease } from "../src/lib/bend.ts";
import {
  biggestFit,
  hoursOf,
  planEdition,
  reviewOf,
  rosterOf,
  scoresOf,
  share,
  teasersOf,
} from "../src/lib/edition.ts";
import { address, paperAddress, readPaper } from "../src/lib/route.ts";
import { rustle } from "../src/lib/rustle.ts";

const HOUR = 3_600_000;
const job = (id: string, outcome: Outcome | null, issues = 1, rule = "ts:S1"): RunJob => ({
  ...{ id, outcome, rule, severity: "HIGH", paths: [`src/${id}.ts`], why: "Because.", tries: 1 },
  ...{ issues: Array.from({ length: issues }, (_, place) => `${id}-${place}`), pr: null },
});
const step = (id: string, lane: Lane, from: number, to: number, message = ""): Segment => ({
  ...{ job: id, lane, from, to, message, subject: "" },
  refused: message.startsWith("refused"),
});
const night = (jobs: RunJob[], segments: Segment[] = []): Run => ({
  summary: {
    ...{ name: "n", repo: "me/app", startedAt: 0, endedAt: 3 * HOUR, finished: true },
    ...{ outcomes: jobs.map(({ outcome }) => outcome), fixed: 0 },
  },
  details: {
    ...{ project: "p", jobs, segments, settings: "", stopReason: null, open: null, usd: null },
    ...{ limits: { omegaUsd: 5, tirionRuns: 80, stopAfterMs: 1 }, tirionRuns: 0 },
    ...{ restarts: [], events: [], brief: null },
  },
});

test("a paper always has an even number of pages and shows every finished job once", () => {
  const outcomes: Outcome[] = ["closed", "ready", "needs-you", "split"];
  for (const amount of [0, 1, 2, 3, 40, 200]) {
    const jobs = Array.from({ length: amount }, (_, place) =>
      job(`j${place}`, outcomes[place % 4] ?? null),
    );
    const sheets = planEdition(night(jobs));
    assert.equal(sheets.length % 2, 0, `${amount} jobs`);
    assert.equal(sheets[0]?.kind, "front");
    assert.equal(sheets.at(-1)?.kind, "back");
    const shown = sheets.flatMap((sheet) => ("jobs" in sheet ? sheet.jobs : []));
    assert.deepEqual(new Set(shown), new Set(jobs.filter(({ outcome }) => outcome !== "split")));
    assert.equal(shown.length, new Set(shown).size);
  }
});

test("the front page has short news of what was fixed first, with the page of the whole story", () => {
  const long = { ...job("fix", "closed"), why: "It hid errors. Nobody saw them." };
  const plan = planEdition(night([job("left", "needs-you"), job("ready", "ready"), long]));
  const teasers = teasersOf(plan);
  assert.deepEqual(
    teasers.map(({ job: { id }, text }) => [id, text]),
    [
      ["fix", "It hid errors."],
      ["left", "Because."],
    ],
  );
  for (const { job: told, page } of teasers) {
    const sheet = plan[page - 1];
    assert.ok(sheet && "jobs" in sheet && sheet.jobs.includes(told));
  }
  const many = Array.from({ length: 60 }, (_, place) => job(`j${place}`, "closed"));
  assert.equal(teasersOf(planEdition(night(many))).length, 6);
  assert.deepEqual(teasersOf(planEdition(night([]))), []);
});

test("jobs are spread evenly over the pages, and no page gets more than it can hold", () => {
  const jobs = Array.from({ length: 23 }, (_, place) => job(`j${place}`, "ready"));
  assert.deepEqual(
    share(jobs, () => 1, 22).map(({ length }) => length),
    [12, 11],
  );
  assert.ok(share(jobs, () => 9, 20).every(({ length }) => length <= 2));
  assert.deepEqual(
    share([], () => 1, 22),
    [],
  );
});

test("the type is as big as fits, within its limits", () => {
  assert.equal(
    biggestFit(() => true),
    1.3,
  );
  assert.equal(
    biggestFit(() => false),
    0.8,
  );
  const size = biggestFit((tried) => tried <= 1.1);
  assert.ok(size <= 1.1 && size > 1.08);
});

test("a job stands in the hour in which its last step ended", () => {
  const jobs = [job("a", "closed"), job("b", "ready"), job("c", "needs-you"), job("d", "split")];
  const segments = [
    ...[step("a", "planner", 0, 5), step("a", "gate", 5, HOUR + 1), step("b", "gate", 0, 9)],
    ...[step("c", "planner", 0, HOUR + 2), step("d", "planner", 0, 2 * HOUR)],
  ];
  const hours = hoursOf(night(jobs, segments));
  assert.deepEqual(
    hours.map(({ from, fixed, ready, left }) => [
      from / HOUR,
      ...[fixed, ready, left].map((list) => list.map(({ id }) => id).join()),
    ]),
    [
      [0, "", "b", ""],
      [1, "a", "", "c"],
    ],
  );
});

test("the crew's work and the rules are counted", () => {
  const segments = [
    step("a", "reviewer", 0, 5, "refused: no"),
    step("a", "reviewer", 5, 9, "approved: Uses `x`. And more."),
    step("b", "reviewer", 9, 10, "approved"),
  ];
  assert.deepEqual(rosterOf(segments), [{ lane: "reviewer", times: 3, ms: 10, refused: 1 }]);
  assert.equal(reviewOf(job("a", "closed"), segments), "Uses “x”.");
  assert.equal(reviewOf(job("b", "closed"), segments), null);
  const jobs = [job("a", "closed", 1), job("b", "ready", 3, "ts:S2"), job("c", "error", 1)];
  assert.deepEqual(scoresOf([...jobs, job("d", "split", 9)]), [
    { rule: "ts:S2", fixed: 0, ready: 3, left: 0 },
    { rule: "ts:S1", fixed: 1, ready: 0, left: 1 },
  ]);
});

test("a turning page starts and ends flat, and never goes through the desk", () => {
  assert.deepEqual(new Set(bend(0, 9)), new Set([0]));
  assert.deepEqual(
    bend(1, 9).map((angle) => Math.round(angle)),
    Array(9).fill(180),
  );
  for (let part = 0; part <= 1; part += 0.05) {
    assert.ok(bend(part, 9).every((angle) => angle >= 0 && angle <= 180));
  }
  const early = bend(0.2, 9);
  const late = bend(0.8, 9);
  assert.ok((early.at(-1) ?? 0) > (early[0] ?? 0), "the free edge is lifted first");
  assert.ok((late.at(-1) ?? 0) < (late[0] ?? 0), "and falls last");
  assert.deepEqual([ease(0), ease(0.5), ease(1)], [0, 0.5, 1]);
});

test("the sound of paper is made of clean numbers, silent at both ends", () => {
  const sound = rustle(8000, 1, 7);
  assert.equal(sound.length, 8000);
  assert.ok(sound.every((value) => Math.abs(value) <= 0.701));
  assert.ok(sound.some((value) => Math.abs(value) > 0.6));
  assert.ok(Math.abs(sound[0] ?? 1) < 0.01 && Math.abs(sound.at(-1) ?? 1) < 0.01);
  assert.deepEqual(sound, rustle(8000, 1, 7));
  assert.notDeepEqual(sound, rustle(8000, 1, 8));
});

test("the paper has an address with a run and a page", () => {
  const name = "2026-12-22T19-00-00-000Z";
  assert.deepEqual(readPaper(paperAddress(name, 4)), { name, page: 4 });
  assert.deepEqual(readPaper(`#paper/${name}`), { name, page: 1 });
  assert.equal(readPaper(address("brief", name)), null);
  assert.equal(readPaper("#paper/../x"), null);
});
