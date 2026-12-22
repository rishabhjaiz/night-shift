import assert from "node:assert/strict";
import { test } from "node:test";
import { onlyKnownNumbers, plainWords, writeWords } from "../src/agents/reporter.ts";
import type { JobRecord, NightState } from "../src/domain/night.ts";
import { plainMarkdown } from "../src/reporting/format.ts";
import { reportMarkdown } from "../src/reporting/report.ts";
import { jobMessage, summaryMessage } from "../src/reporting/slack-messages.ts";
import { fakeModels } from "./world.ts";

const job = (change: Partial<JobRecord>): JobRecord => ({
  id: "s1-aaaaaaaa",
  path: "src/a.js",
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
  assert.ok(onlyKnownNumbers(words("From 9 to 8."), '{"a":"9 to 8 open"}'));
  assert.ok(!onlyKnownNumbers(words("Fixed 12 issues"), "1 and 2"));
  assert.ok(!onlyKnownNumbers(words("Fixed twelve issues"), "12"));

  const lying = fakeModels({ report: () => JSON.stringify(words("Closed 500 issues")) });
  const result = await writeWords(night(), lying.fast);
  assert.match(result.problem ?? "", /number that isn't in the facts/);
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
  const slack = [
    jobMessage(job({ why: nasty, path: "<!here>" })),
    summaryMessage(night({ jobs: [job({ outcome: "error", why: nasty })] }), plainWords(night())),
  ].join("\n");
  assert.ok(!slack.includes("<!"));
  const markdown = plainMarkdown(nasty);
  assert.ok(!/@octocat|#12|<img|\]\(|https:\/\//.test(markdown), markdown);
});
