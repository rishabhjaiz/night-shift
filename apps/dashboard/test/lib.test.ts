import assert from "node:assert/strict";
import { test } from "node:test";
import type { Lane, Segment } from "@debt-crew/contract";
import { whatHappened } from "../src/lib/agents.ts";
import { readDiff } from "../src/lib/diff.ts";
import { count, duration, firstSentence, shorten } from "../src/lib/format.ts";
import { resultLine } from "../src/lib/outcomes.ts";
import { readSettings } from "../src/lib/settings.ts";
import { stripPieces, ticks, timeByLane, timeScale } from "../src/lib/timeline.ts";

const MINUTE = 60_000;
const segment = (lane: Lane, from: number, to: number, message = ""): Segment => ({
  ...{ lane, from, to, message },
  ...{ job: "a", refused: false, subject: "" },
});

test("the result names only what there is", () => {
  assert.equal(
    resultLine(["closed", "merged", "needs-you", "error"], false),
    "2 closed, 2 need you",
  );
  assert.equal(resultLine(["needs-you", null], true), "1 needs you, 1 in progress");
  assert.equal(resultLine([null], false), "1 unfinished");
  assert.equal(resultLine([], true), "No issues picked yet");
});

test("times and counts read like speech", () => {
  assert.equal(duration(200), "1 s");
  assert.equal(duration(59.6 * MINUTE), "1 h");
  assert.equal(duration(76 * MINUTE), "1 h 16 min");
  assert.equal(count(1, "try", "tries"), "1 try");
  assert.equal(count(2, "try", "tries"), "2 tries");
  assert.equal(shorten("one two three", 9), "one two…");
  assert.equal(firstSentence("It uses v1.2 now. More."), "It uses v1.2 now.");
  assert.equal(firstSentence("No end"), "No end.");
  assert.equal(firstSentence(""), "");
});

test("a time outside the run stays on the edge of the timeline", () => {
  const place = timeScale(1000, 11_000, 500);
  assert.deepEqual([0, 1000, 6000, 11_000, 99_000].map(place), [0, 0, 250, 500, 500]);
});

test("the axis shows round times, and fewer when it is narrow", () => {
  const wide = ticks(MINUTE, 76 * MINUTE, 1000);
  assert.equal(wide.step, 10 * MINUTE);
  assert.ok(wide.times.every((time) => time % wide.step === 0));
  assert.ok(ticks(MINUTE, 76 * MINUTE, 300).times.length < wide.times.length);
});

test("the legend adds up each agent and leaves out who never worked", () => {
  const segments = [segment("tirion", 0, 5), segment("planner", 5, 6), segment("tirion", 6, 10)];
  assert.deepEqual(timeByLane(segments), [
    { lane: "planner", ms: 1 },
    { lane: "tirion", ms: 9 },
  ]);
  assert.deepEqual(stripPieces(["tirion", "tirion", null, "tirion"]), [
    { lane: "tirion", parts: 2 },
    { lane: null, parts: 1 },
    { lane: "tirion", parts: 1 },
  ]);
});

test("a step is told without the time that stands beside it", () => {
  assert.equal(whatHappened(segment("tirion", 0, 1, "try 1 finished in 540s")), "Try 1 finished");
});

test("a diff keeps its lines, also those that look like a header", () => {
  const diff =
    "diff --git a/x b/x\nindex 1..2\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n same\n-old\n+++i;\n";
  assert.deepEqual(
    readDiff(diff).map(({ kind, text }) => [kind, text]),
    [
      ["at", "@@ -1 +1 @@"],
      ["same", " same"],
      ["out", "-old"],
      ["in", "+++i;"],
    ],
  );
});

test("an empty filter says that it lets everything through", () => {
  const blocks = readSettings(
    "issues:\n  rules: []\n  skip_paths: []\n  languages:\n    - ts\n\nmerge: never\n",
  );
  assert.deepEqual(
    blocks.map((lines) => lines.map((l) => [l.indent, l.key, l.value, l.meansAll])),
    [
      [
        [0, "issues", "", false],
        [2, "rules", "[]", true],
        [2, "skip_paths", "[]", false],
        [2, "languages", "", false],
        [4, null, "- ts", false],
      ],
      [[0, "merge", "never", false]],
    ],
  );
});
