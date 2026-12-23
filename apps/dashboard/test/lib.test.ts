import assert from "node:assert/strict";
import { test } from "node:test";
import type { Lane, OpenRule, RunDetails, RunJob, Segment } from "@nocturnal-workers/contract";
import { readDiff } from "../src/lib/diff.ts";
import { count, duration, firstSentence, shorten } from "../src/lib/format.ts";
import { findRules, issueCount, severitiesOf, splitPath, titleOfRule } from "../src/lib/issues.ts";
import { needsYouCount, resultLine } from "../src/lib/outcomes.ts";
import { activity, countTries, ruleBars } from "../src/lib/overview.ts";
import { bannerOf, inPrint, mergingStoppedAt, progressOf } from "../src/lib/paper.ts";
import { address, dataAddress, readRoute } from "../src/lib/route.ts";
import { readSettings } from "../src/lib/settings.ts";
import {
  endingOf,
  headline,
  opening,
  powerCuts,
  tellNight,
  tellStep,
  timePerIssue,
  timeShares,
  titleOf,
} from "../src/lib/story.ts";

const MINUTE = 60_000;
const segment = (lane: Lane, from: number, to: number, message = ""): Segment => ({
  ...{ lane, from, to, message },
  ...{ job: "a", refused: false, subject: "" },
});

test("the result names only what there is, and counts issues, not jobs", () => {
  const line = (outcomes: RunJob["outcome"][], fixed: number, running = false) =>
    resultLine({ outcomes, fixed }, running);
  assert.equal(line(["closed", "split", "needs-you", "error"], 7), "7 issues fixed, 2 need you");
  assert.equal(line(["needs-you", null], 0, true), "1 needs you, 1 in progress");
  assert.equal(line(["ready", "has-pr"], 0), "1 ready to merge, 1 already in a pull request");
  assert.equal(line(["left-alone"], 0), "1 left alone as before");
  assert.equal(needsYouCount(["has-pr", "left-alone"]), 0);
  assert.equal(line([null], 0), "1 unfinished");
  assert.equal(line([], 0, true), "No issues picked yet");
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

const job = (id: string, more: Partial<RunJob> = {}): RunJob => ({
  ...{ id, paths: [`src/${id}.ts`], rule: "ts:S1", severity: "HIGH", issues: [], why: "" },
  ...{ outcome: null, tries: 1, pr: null },
  ...more,
});
const details = (more: Partial<RunDetails>): RunDetails => ({
  ...{ project: "p", jobs: [], segments: [], settings: "", stopReason: null, open: null },
  ...{ limits: { omegaUsd: 5, tirionRuns: 80, stopAfterMs: 1 }, usd: null, tirionRuns: 0 },
  ...{ restarts: [], events: [], brief: null },
  ...more,
});

test("the night is told in the order it happened", () => {
  const late = { ...segment("planner", 9 * MINUTE, 10 * MINUTE), job: "late" };
  const night = tellNight(
    details({
      jobs: [job("never"), job("late"), job("a"), job("never-too")],
      segments: [segment("planner", 0, MINUTE), late],
    }),
  );
  assert.deepEqual(
    night.map((part) => part.job.id),
    ["a", "late", "never", "never-too"],
  );
});

test("every power cut says when the crew was back and what it went on with", () => {
  const summary = { name: "n", repo: "r", startedAt: 0, outcomes: [], fixed: 0 };
  const cut = { lastSeen: "1970-01-01T00:04:00Z", at: "1970-01-01T00:07:00Z" };
  const restarts = [
    { ...cut, next: "gate" },
    { ...cut, next: "new-step" },
    { ...cut, next: null },
  ];
  const cuts = (endedAt: number | null, finished: boolean, more: Partial<RunDetails>) =>
    powerCuts({ summary: { ...summary, endedAt, finished }, details: details(more) });
  const back = { from: 4 * MINUTE, until: 7 * MINUTE };
  const told = [
    { ...back, next: "Waiting for GitHub and SonarQube" },
    { ...back, next: "new-step" },
    { ...back, next: null },
  ];
  assert.deepEqual(cuts(null, false, { restarts }), told);
  assert.deepEqual(cuts(9 * MINUTE, true, { restarts }), told);

  // Killed, and nobody has started it again. Only a night that saved something can go on.
  const open = { before: 3, after: null };
  assert.deepEqual(cuts(9 * MINUTE, false, { open }), [
    { from: 9 * MINUTE, until: null, next: null },
  ]);
  assert.deepEqual(cuts(9 * MINUTE, false, {}), []);
  assert.deepEqual(cuts(null, false, { open }), []);
});

test("a failed try is told once, and two different refusals are both told", () => {
  const no = (lane: Lane, message: string) => ({ ...segment(lane, 0, 1, message), refused: true });
  const segments = [
    no("tirion", "try 1 failed: No approval"),
    no("tirion", "refused: No approval"),
    no("reviewer", "refused: Too much"),
    no("reviewer", "refused: Still too much"),
  ];
  const [told] = tellNight(details({ jobs: [job("a")], segments }));
  assert.ok(told);
  assert.deepEqual(
    told.steps.map((step) => tellStep(step).words),
    ["No approval", "Too much", "Still too much"],
  );
});

test("a step is told as a sentence, and only what the log says", () => {
  const tell = (lane: Lane, message: string) => tellStep(segment(lane, 0, 1, message));
  assert.deepEqual(tell("reviewer", "approved: it fits."), {
    who: "The Reviewer",
    did: "agreed",
    words: "It fits.",
  });
  assert.equal(tell("planner", "picked: Easy.").did, "chose this issue");
  assert.equal(tell("planner", "left alone: Too risky.").did, "left it alone");
  assert.equal(tell("gate", "2 issues closed on main").did, "confirmed that the problem is gone");
  assert.equal(tell("gate", "CI passed, quality gate passed").did, "said yes");
  assert.equal(tell("gate", "something new").words, "Something new");
});

test("every ending says who has to do what", () => {
  const pr = { number: 7, url: "" };
  assert.equal(endingOf(job("a")), null);
  assert.equal(
    endingOf(job("a", { outcome: "closed", tries: 2, pr })),
    "Fixed on try 2, merged as pull request 7, and SonarQube confirmed it.",
  );
  assert.match(endingOf(job("a", { outcome: "merged", pr })) ?? "", /not confirmed it yet/);
  assert.match(endingOf(job("a", { outcome: "ready", pr })) ?? "", /Pull request 7 waits for you/);
  assert.equal(endingOf(job("a", { outcome: "needs-you", tries: 0 })), "Not tried.");
});

test("the headline is one sentence about the result", () => {
  const say = (outcomes: RunJob["outcome"][], fixed: number, running = false) =>
    headline({ outcomes, fixed }, running);
  assert.equal(say(["closed", "merged"], 8), "The crew fixed 8 issues");
  assert.equal(
    say(["closed", "ready", "error", "split", null], 1, true),
    "The crew fixed 1 issue, has 1 fix ready to merge and left 1 for you",
  );
  assert.equal(say([null], 0, true), "The crew is at work");
  assert.equal(say([], 0), "Nothing was fixed");
});

test("the opening leaves out what was not saved", () => {
  const summary = { name: "n", repo: "o/r", startedAt: 0, finished: true, outcomes: [], fixed: 0 };
  const told = (endedAt: number | null, more: Partial<RunDetails>) =>
    opening({ summary: { ...summary, endedAt }, details: details(more) });
  const full = told(MINUTE, {
    ...{ open: { before: 9, after: 7 }, tirionRuns: 2, stopReason: "the time is up" },
    segments: [{ ...segment("tirion", 0, 1, "refused: x"), refused: true }],
  });
  assert.match(full, /from 9 open issues to 7\. Tirion made 2 tries, and 1 did not get through\./);
  assert.match(full, /stopped because the time is up\.$/);
  assert.match(told(MINUTE, {}), /cut off before its end\.$/);
  const skipped = [job("a", { outcome: "has-pr" })];
  assert.match(told(null, { jobs: skipped }), /left out 1 batch, because earlier pull requests/);
  const known = [job("a", { outcome: "left-alone" })];
  assert.match(told(null, { jobs: known }), /remembered 1 decision of earlier nights/);
  assert.doesNotMatch(told(null, { open: { before: 9, after: null } }), /SonarQube|cut off/);
});

test("the time per issue counts the whole run, and nothing without a fix", () => {
  assert.equal(timePerIssue(6, 38 * MINUTE), (38 / 6) * MINUTE);
  assert.equal(timePerIssue(0, MINUTE), null);
  assert.equal(needsYouCount(["needs-you", "closed", "error", null]), 2);
});

test("the time is added up by kind of work, without what took none", () => {
  const segments = [segment("planner", 0, 5), segment("gate", 5, 6), segment("skeptic", 6, 10)];
  assert.deepEqual(timeShares(segments), [
    { name: "Preparing and reviewing", ms: 9 },
    { name: "Waiting for GitHub and SonarQube", ms: 1 },
  ]);
});

test("a file name becomes a title", () => {
  assert.equal(titleOf(["a/transfer-balance-dialog.component.ts"]), "Transfer balance dialog");
  assert.equal(titleOf(["userAccount_menu.html"]), "User account menu");
  assert.equal(titleOf([".eslintrc"]), ".eslintrc");
  assert.equal(titleOf(["a.ts", "b.ts", "c.ts"]), "A and 2 more files");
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

test("the address names a tab and an item, and nonsense leads to the dashboard", () => {
  assert.deepEqual(readRoute(""), { tab: "home", item: null });
  assert.deepEqual(readRoute("#runs"), { tab: "runs", item: null });
  assert.deepEqual(readRoute(address("brief", "a/b c")), { tab: "brief", item: "a/b c" });
  assert.deepEqual(readRoute("#nope/x"), { tab: "home", item: "x" });
  assert.deepEqual(readRoute("#runs/%"), { tab: "runs", item: null });
});

const rule = (key: string, severity: string, ...files: [string, number][]): OpenRule => ({
  ...{ key, severity, name: "", risky: false, batches: 1 },
  files: files.map(([path, amount]) => ({
    ...{ path, last: null },
    issues: Array.from({ length: amount }, (_, i) => ({
      ...{ key: `${path}${i}`, line: i, message: "Use this (https://a.test/x)" },
    })),
  })),
});
const RULES = [
  rule("ts:S1", "HIGH", ["src/a.ts", 1], ["src/b.ts", 3]),
  rule("web:S2", "MEDIUM", ["src/a.html", 2]),
];

test("open issues are found by file, rule and message, and stay under their rule", () => {
  const find = (text: string, severity: string | null = null) =>
    findRules(RULES, { text, severity }).map(({ key, files }) => [
      key,
      files.map(({ path }) => path),
    ]);
  assert.deepEqual(find("B.TS s1"), [["ts:S1", ["src/b.ts"]]]);
  assert.deepEqual(find("use", "MEDIUM"), [["web:S2", ["src/a.html"]]]);
  assert.deepEqual(find("use", "LOW"), []);
  assert.equal(issueCount(RULES), 6);
  assert.deepEqual(severitiesOf(RULES.toReversed()), ["HIGH", "MEDIUM"]);
  assert.deepEqual(splitPath("a.ts"), { folder: "", file: "a.ts" });
});

test("a rule has SonarQube's title, or else the words of its first issue", () => {
  assert.equal(titleOfRule(rule("ts:S1", "HIGH", ["a", 1])), "Use this");
  assert.equal(titleOfRule({ ...rule("ts:S1", "HIGH", ["a", 1]), name: "Title" }), "Title");
  assert.equal(titleOfRule(rule("ts:S1", "HIGH")), "S1");
});

test("the bars show the biggest rules, and the average counts all of them", () => {
  const { bars, average } = ruleBars(RULES.toReversed(), 1);
  assert.deepEqual(
    bars.map((bar) => [bar.rule.key, bar.issues, bar.share]),
    [["ts:S1", 4, 1]],
  );
  assert.equal(average, 3);
  assert.deepEqual(ruleBars([], 5), { bars: [], average: 0 });
});

test("first tries count only when the fix went through", () => {
  const jobs = [
    job("a", { outcome: "closed" }),
    job("b", { outcome: "ready", tries: 2 }),
    job("c", { outcome: "needs-you", tries: 3 }),
    job("d", { outcome: "needs-you", tries: 0 }),
    job("e"),
  ];
  assert.deepEqual(countTries(jobs), { first: 1, later: 1, failed: 1, total: 3 });
});

test("the map says how much of each piece of time an agent worked", () => {
  const map = activity([segment("tirion", 5, 15), segment("gate", 0, 5)], 0, 20, 2);
  const busy = (lane: Lane) => map.find((row) => row.lane === lane)?.slots.map((s) => s.busy);
  assert.deepEqual(busy("tirion"), [0.5, 0.5]);
  assert.deepEqual(busy("gate"), [0.5, 0]);
  assert.deepEqual(busy("skeptic"), [0, 0]);
});

test("the banner of the front page tells the most important fact first", () => {
  const banner = (fixed: number, jobs: RunJob[], events: RunDetails["events"] = []) =>
    bannerOf({
      summary: {
        ...{ name: "n", repo: "me/app", startedAt: 0, endedAt: 1, finished: true },
        ...{ outcomes: [], fixed },
      },
      details: details({ jobs, events }),
    });
  const ready = job("r", { outcome: "ready", issues: ["1", "2"] });
  const left = job("l", { outcome: "needs-you", issues: ["3"] });
  const stop = {
    time: "1970-01-01T00:05:00Z",
    agent: "crew",
    message: "No more merges tonight: x",
  };
  assert.equal(banner(1, [ready, left]), "Crew fixes 1 issue");
  assert.equal(banner(25, [], [stop]), "Crew fixes 25 issues, then stops its own merging");
  assert.equal(banner(0, [ready, left]), "Fixes for 2 issues wait for your yes");
  assert.equal(banner(0, [left]), "Crew leaves 1 issue for a person");
  assert.equal(banner(0, []), "Nothing was fixed");
  assert.equal(mergingStoppedAt({ events: [stop] }), 5 * MINUTE);
  assert.equal(mergingStoppedAt({ events: [] }), null);
  assert.equal(inPrint("`a` is not ``b``"), "“a” is not “b”");
  assert.equal(
    inPrint("a change to apps/api/user.service.ts and/or more"),
    "a change to user.service.ts and/or more",
  );
});

test("the chart of the night counts issues when their last step ends", () => {
  const step = (id: string, to: number) => ({ ...segment("gate", 0, to), job: id });
  const jobs = [
    job("late", { outcome: "ready", issues: ["1", "2"] }),
    job("first", { outcome: "closed", issues: ["3"] }),
    job("left", { outcome: "needs-you", issues: ["4"] }),
    job("no-steps", { outcome: "closed", issues: ["5"] }),
  ];
  const segments = [step("late", 9), step("first", 2), step("first", 5), step("left", 6)];
  assert.deepEqual(progressOf({ jobs, segments }), [
    { at: 5, fixed: 1, ready: 0 },
    { at: 9, fixed: 1, ready: 2 },
  ]);
});

test("the data comes from the server, or from a file in a saved copy", () => {
  assert.equal(dataAddress("runs", {}, false), "api/runs?");
  assert.equal(dataAddress("runs", { run: "a" }, true), "api/runs/a.json");
  const params = { run: "a", job: "b/..", try: "2" };
  assert.equal(dataAddress("reasoning", params, false), "api/reasoning?run=a&job=b%2F..&try=2");
  assert.equal(dataAddress("reasoning", params, true), "api/reasoning/a/b%2F../2.json");
});
