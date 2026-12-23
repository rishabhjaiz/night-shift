import assert from "node:assert/strict";
import { test } from "node:test";
import { plainWords, unknownNumbers, writeWords } from "../src/agents/reporter.ts";
import type { Job } from "../src/domain/job.ts";
import { HAS_PR, type JobRecord, type NightState } from "../src/domain/night.ts";
import { countsLine, plainMarkdown } from "../src/reporting/format.ts";
import { reportMarkdown } from "../src/reporting/report.ts";
import { issuesAnswer } from "../src/reporting/slack-answers.ts";
import { startMessage, summaryMessage } from "../src/reporting/slack-messages.ts";
import { testConfig } from "./helpers.ts";
import { fakeModels } from "./world.ts";

const job = (change: Partial<JobRecord>): JobRecord => ({
  id: "s1-aaaaaaaa",
  paths: ["src/a.js"],
  rule: "javascript:S1",
  severity: "HIGH",
  issues: ["k1"],
  outcome: "closed",
  step: "",
  why: "It helps",
  plan: "",
  review: "",
  tries: 1,
  refusals: [],
  pr: { number: 4, url: "https://github.test/me/app/pull/4" },
  mergeSha: null,
  omegaUsd: 0.05,
  startedAt: 0,
  endedAt: 1,
  ...change,
});

const night = (change: Partial<NightState> = {}): NightState => ({
  repo: "me/app",
  project: "me_app",
  local: false,
  startedAt: 0,
  stopAt: 1,
  endedAt: 1,
  stopReason: "the time is up",
  turn: 1,
  turnActive: false,
  jobs: [job({}), job({ outcome: "needs-you", refusals: [{ by: "skeptic", reason: "Case 7" }] })],
  activeSession: null,
  tirionRuns: 2,
  tirionUsd: 0.2,
  tirionUnknown: 1,
  spend: { inputTokens: 0, outputTokens: 0, totalTokens: 0, usd: 0.1 },
  usdByAgent: { planner: 0.1 },
  mergingStopped: null,
  before: { open: 9, gate: "OK" },
  after: { open: 8, gate: null },
  restarts: [],
  words: null,
  ...change,
});

test("the Reporter can't bring in numbers of its own", async () => {
  const words = (headline: string) => ({ headline, best_catch: "None", went_wrong: "None" });
  assert.deepEqual(unknownNumbers(words("From 9 to 8."), '{"a":"9 to 8 open"}'), []);
  assert.deepEqual(unknownNumbers(words("Fixed 12 issues"), "1 and 2"), ["12"]);
  assert.deepEqual(unknownNumbers(words("Twelve are fixed"), "12 fixed"), []);
  assert.deepEqual(unknownNumbers(words("Twelve are fixed"), "11 fixed"), ["Twelve"]);

  const lying = fakeModels({ report: () => JSON.stringify(words("Closed 500 issues")) });
  const result = await writeWords(night(), lying.fast);
  assert.match(result.problem ?? "", /number that isn't in the facts: 500/);
  assert.deepEqual(result.words, plainWords(night()));
  assert.match(result.words.best_catch, /skeptic stopped a change in src\/a\.js: Case 7/);
});

test("an unknown Tirion cost and an unknown gate are said, not hidden", () => {
  const text = reportMarkdown(night(), plainWords(night()));
  assert.match(text, /1 runs unknown/);
  assert.match(text, /gate has no result yet/);
  assert.match(text, /not a bill/);
});

test("text from code can't tag people in Slack or on GitHub", () => {
  const nasty = "<!channel> @octocat <img> fixes #12 [x](https://evil.test)";
  const bad = job({ outcome: "error", why: nasty, paths: ["<!here>", "b"] });
  const state = night({ jobs: [bad], stopReason: nasty, mergingStopped: nasty });
  const words = { headline: nasty, best_catch: nasty, went_wrong: nasty };
  const slack = JSON.stringify(summaryMessage(state, words));
  assert.ok(!slack.includes("<!"));
  const markdown = plainMarkdown(nasty);
  assert.ok(!/@octocat|#12|<img|\]\(|https:\/\//.test(markdown), markdown);
});

test("the last Slack message has the result in numbers and stays within Slack's limits", () => {
  const long = "x".repeat(2000);
  const jobs = Array.from({ length: 40 }, (_, i) =>
    job({ outcome: i % 2 ? "needs-you" : "closed", why: long, paths: [`src/${long}${i}.js`, "b"] }),
  );
  const state = night({ jobs, endedAt: 67 * 60_000, after: { open: 8, gate: "OK" } });
  const words = { headline: long, best_catch: long, went_wrong: long };
  const { text, blocks } = summaryMessage(state, words);
  const all = JSON.stringify(blocks);
  assert.match(text, /Closed 20/);
  assert.match(all, /20 issues fixed/);
  assert.match(all, /\*9 → 8\* open/);
  assert.match(all, /1 h 7 min/);
  assert.match(all, /and 15 more/);
  assert.ok(blocks.length <= 50);
  const texts = blocks.flatMap((block) => (block.text as { text: string } | undefined)?.text ?? []);
  assert.ok(texts.every((item) => item.length <= 3000));
});

test("the last Slack message has one line for each rule, with links to its pull requests", () => {
  const pr = (number: number) => ({ number, url: `https://github.test/me/app/pull/${number}` });
  const ready = [1, 2, 3, 4, 5, 6, 7].map((n) => job({ outcome: "ready", pr: pr(n) }));
  const many = ["S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10"].map((rule) =>
    job({ outcome: "needs-you", rule: `ts:${rule}`, why: "It is a false alarm. More words." }),
  );
  const state = night({ jobs: [...ready, ...many], mergingStopped: "main is red" });
  const words = { headline: "Head.", best_catch: "A catch.", went_wrong: "It went wrong." };
  const all = JSON.stringify(summaryMessage(state, words).blocks);
  assert.match(
    all,
    /\*S1\* {2}· {2}7 issues {2}· {2}<https:\/\/github\.test\/me\/app\/pull\/1\|#1> /,
  );
  assert.match(all, /pull\/5\|#5> and 2 more/);
  assert.match(all, /_It is a false alarm\._/);
  assert.match(all, /…and 1 more rule in the report/);
  // Every fact stands there once, and Slack's columns are not used.
  assert.equal(all.match(/main is red/g)?.length, 1);
  assert.doesNotMatch(all, /Head\.|It went wrong|More words|"fields"/);
});

test("the issues for the next night are listed by rule, the biggest first", () => {
  const batch = (rule: string, issues: number) =>
    ({ rule, severity: "HIGH", issues: Array.from({ length: issues }) }) as unknown as Job;
  const jobs = [batch("ts:S1", 2), batch("ts:S2", 4), batch("ts:S2", 3)];
  const { text, blocks } = issuesAnswer({
    jobs,
    total: 14,
    read: 14,
    skipped: 1,
    inPr: 4,
    alone: 0,
  });
  assert.equal(text, "9 issues for the next night");
  const all = JSON.stringify(blocks);
  assert.match(
    all,
    /• {2}\*S2\* {2}· {2}high {2}· {2}7 issues in 2 batches\\n• {2}\*S1\*.*2 issues in 1 batch"/,
  );
  assert.match(all, /14 open issues match.*4 already in a pull request.*1 in skipped paths/);
});

test("the first Slack message says what the night will do", () => {
  const all = JSON.stringify(startMessage(testConfig(), 130, 46));
  assert.match(all, /\*130 issues\* to fix in .*, in 46 batches/);
  assert.match(all, /You merge/);
});

test("a batch counts all its issues, and the Reporter may say how many", async () => {
  const batch = job({ issues: ["a", "b", "c", "d", "e"], paths: ["a.js", "b.js"] });
  const state = night({ jobs: [batch, job({})], before: { open: 178, gate: "OK" } });
  state.after = { open: 172, gate: "OK" };
  assert.equal(
    plainWords(state).headline,
    "Closed 6 issues in 2 batches, Ready for you 0, Needs you 0.",
  );
  assert.match(reportMarkdown(state, plainWords(state)), /## Closed \(6 issues in 2 batches\)/);
  assert.match(reportMarkdown(state, plainWords(state)), /- 1 try, /);
  const words = { headline: "6 issues are gone.", best_catch: "None.", went_wrong: "Nothing." };
  const { problem } = await writeWords(
    state,
    fakeModels({ report: () => JSON.stringify(words) }).fast,
  );
  assert.equal(problem, null);
});

test("what already has a pull request is told in short, and never needs you", () => {
  const skipped = { why: HAS_PR, tries: 0, pr: null, issues: ["k1", "k2"], paths: ["src/z.js"] };
  // The second one was saved before this result had a name of its own.
  const jobs = [job({ ...skipped, outcome: "has-pr" }), job({ ...skipped, outcome: "needs-you" })];
  const state = night({ jobs });
  assert.match(countsLine(state), /Needs you 0, Already has a pull request 4 issues in 2 batches$/);
  const text = reportMarkdown(state, plainWords(state));
  assert.match(text, /## Needs you \(0\)\n\nNothing needs you\./);
  assert.equal(text.match(/^- src\/z\.js, S1$/gm)?.length, 2);
  const message = JSON.stringify(summaryMessage(state, plainWords(state)));
  assert.match(message, /4 already in a pull request/);
  assert.doesNotMatch(message, /🔎|z\.js/);
  assert.doesNotMatch(JSON.stringify(summaryMessage(night(), plainWords(night()))), /already in/);
});

test("what is left alone as before is told apart, with the reason, and never needs you", () => {
  const why = "Left alone since the night of 1 May, and the code is still the same. False alarm";
  const state = night({
    jobs: [job({ outcome: "left-alone", why, tries: 0, paths: ["src/z.js"] })],
  });
  assert.match(countsLine(state), /Needs you 0, Left alone as before 1 issue in 1 batch$/);
  const text = reportMarkdown(state, plainWords(state));
  assert.match(text, /^- src\/z\.js, \[S1\]\(https:.*\): Left alone since .* False alarm$/m);
  const message = JSON.stringify(summaryMessage(state, plainWords(state)));
  assert.match(message, /1 left alone as before/);
  assert.doesNotMatch(message, /🔎/);
});
