import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import type { ModelProvider } from "@future-agi/omega-core";
import { readEvents } from "../src/events.ts";
import { createRedactor } from "../src/redact.ts";
import type { TestResult } from "../src/sandbox.ts";
import { Shift } from "../src/shift.ts";
import { SonarClient } from "../src/sonar.ts";
import type { TirionRun } from "../src/tirion.ts";
import { fakeServer, makeRepo, tempDir, testConfig } from "./helpers.ts";

const issue = (key: string, path: string, rule: string) => ({
  key,
  rule: `javascript:${rule}`,
  component: `me_app:${path}`,
  line: 1,
  message: "Fix this",
  impacts: [{ severity: "HIGH" }],
});

type Answer = { job: string; action: string };

interface Options {
  /** Picks the Planner's answer from the job ids it was shown. */
  plan?: (ids: string[], call: number) => Answer | string;
  tests?: (command: string, filesDir: string | null) => TestResult;
  work?: (copy: string, call: number) => Partial<TirionRun>;
  tirionRuns?: number;
}

async function setUp(t: TestContext, options: Options = {}) {
  const root = tempDir(t);
  const baseUrl = await fakeServer(t, (url, _request, response) => {
    const answers: Record<string, unknown> = {
      "/api/issues/search": {
        total: 3,
        issues: [
          issue("k1", "package.json", "S9"),
          issue("k2", "src/a.js", "S1"),
          issue("k3", "src/a.js", "S2"),
        ],
      },
      "/api/components/show": { component: { organization: "me" } },
      "/api/rules/show": { rule: { name: "Rule", htmlDesc: "<p>Why</p>" } },
    };
    response.end(JSON.stringify(answers[url.pathname]));
  });
  let planCalls = 0;
  const provider: ModelProvider = {
    id: "fake:planner",
    supports: ["text"],
    async generate(request) {
      const seen = JSON.stringify(request.messages);
      const ids = [...new Set(seen.match(/s\d-[0-9a-f]{8}/g) ?? [])];
      const pick = options.plan ?? (([job = ""]) => ({ job, action: "fix" }));
      const answer = pick(ids, ++planCalls);
      if (typeof answer === "string") return { content: answer };
      const rest = { why: "It helps", change: "Change it", must_stay_the_same: "All" };
      return { content: JSON.stringify({ ...answer, ...rest }) };
    },
  };
  const tasks: string[] = [];
  const config = testConfig();
  if (options.tirionRuns) config.budget.tirionRuns = options.tirionRuns;
  const runDir = join(root, "run");
  const shift = new Shift({
    config,
    runDir,
    provider,
    sonar: new SonarClient("token", { baseUrl }),
    redact: createRedactor({}, "/nowhere"),
    cloneUrl: `file://${makeRepo(root)}`,
    sandbox: {
      test: async (command, filesDir) =>
        options.tests?.(command, filesDir) ?? { ok: true, output: "" },
    },
    tirion: async (task) => {
      task.beforeStart("0123456789abcdef");
      tasks.push(readFileSync(task.taskFile, "utf8"));
      const work =
        options.work ??
        ((copy: string, call: number) => {
          writeFileSync(join(copy, "src/a.js"), `one\nfixed ${call}\n`);
          return {};
        });
      const base = { ok: true, problem: "", decision: null, usage: null, session: '{"events":[]}' };
      return { ...base, ...work(task.copy, tasks.length) };
    },
  });
  const events = () => readEvents(join(runDir, "events.jsonl"));
  return { shift, runDir, tasks, events, planCalls: () => planCalls };
}

test("a job goes from plan to a checked fix, and everything is saved", async (t) => {
  const { shift, runDir, events } = await setUp(t);
  const result = await shift.runOne();
  assert.equal(result?.result, "fixed");
  assert.equal(result.tries, 1);
  const dir = join(runDir, "jobs", result.job, "try-1");
  assert.match(readFileSync(join(dir, "change.diff"), "utf8"), /\+fixed 1/);
  assert.equal(readFileSync(join(dir, "files/src/a.js"), "utf8"), "one\nfixed 1\n");
  for (const file of ["task.md", "decision.json", "reasoning.json", "reasoning.md"]) {
    assert.ok(existsSync(join(dir, file)), file);
  }
  assert.ok(existsSync(join(runDir, "turns/1/checkpoint.json")));
  assert.match(readFileSync(join(runDir, "turns/1/traces.json"), "utf8"), /planner/);
  assert.deepEqual(
    events().map((event) => event.type),
    ["queue", "code", "needs-you", "baseline", "plan", "start", "change", "checks", "fixed"],
  );
});

test("a failing test goes back to Tirion, and the next try can pass", async (t) => {
  const { shift, tasks } = await setUp(t, {
    tests: (command, filesDir) => {
      const first = filesDir?.includes("try-1") && command === "npm test";
      return first ? { ok: false, output: "expected 1, got 2" } : { ok: true, output: "" };
    },
  });
  const result = await shift.runOne();
  assert.deepEqual([result?.result, result?.tries], ["fixed", 2]);
  assert.doesNotMatch(tasks[0] ?? "", /refused/);
  assert.match(tasks[1] ?? "", /expected 1, got 2/);
});

test("after 2 repair tries a person is needed", async (t) => {
  const { shift, tasks } = await setUp(t, { work: () => ({}) });
  const result = await shift.runOne();
  assert.equal(tasks.length, 3);
  assert.equal(result?.result, "needs-you");
  assert.match(result.why, /after 3 tries: Nothing was changed/);
});

test("a failed Tirion run is a try, and its change is not tested", async (t) => {
  let tested = 0;
  const { shift } = await setUp(t, {
    work: (copy, call) => {
      writeFileSync(join(copy, "src/a.js"), `half ${call}\n`);
      return { ok: call === 2, problem: "stopped" };
    },
    tests: (_command, filesDir) => {
      if (filesDir) tested++;
      return { ok: true, output: "" };
    },
  });
  assert.deepEqual((await shift.runOne())?.tries, 2);
  assert.equal(tested, 2);
});

test("a job the Planner leaves alone is reported, and the next one is taken", async (t) => {
  const { shift, events } = await setUp(t, {
    plan: ([job = ""], call) => ({ job, action: call === 1 ? "leave" : "fix" }),
  });
  assert.equal((await shift.runOne())?.result, "fixed");
  const left = events().filter((event) => event.type === "needs-you");
  assert.equal(left.length, 2);
  assert.notEqual(left[1]?.job, events().at(-1)?.job);
});

test("an answer with an unknown job is asked again, at most 3 times", async (t) => {
  const { shift, planCalls } = await setUp(t, {
    plan: ([job = ""], call) => ({ job: call < 3 ? "s9-unknown" : job, action: "fix" }),
  });
  assert.equal((await shift.runOne())?.result, "fixed");
  assert.equal(planCalls(), 3);
});

test("nothing starts when the tests already fail", async (t) => {
  const { shift, tasks } = await setUp(t, { tests: () => ({ ok: false, output: "broken" }) });
  await assert.rejects(shift.runOne(), /already fails before any change:\nbroken/);
  assert.equal(tasks.length, 0);
});

test("the limit on Tirion runs is hard", async (t) => {
  const { shift, tasks } = await setUp(t, { work: () => ({}), tirionRuns: 2 });
  await assert.rejects(shift.runOne(), /limit of 2 Tirion runs/);
  assert.equal(tasks.length, 2);
});
