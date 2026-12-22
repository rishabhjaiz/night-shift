import assert from "node:assert/strict";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import type { Run } from "@debt-crew/contract";
import { startDashboard } from "../src/dashboard/server.ts";
import { jobsFromEvents, workSegments } from "../src/dashboard/timeline.ts";
import { makeRepo, tempDir } from "./helpers.ts";
import { fakeModels, makeNight, startWorld } from "./world.ts";

const at = (second: number, agent: string, type: string, job?: string) => ({
  seq: second,
  time: new Date(second * 1000).toISOString(),
  agent,
  type,
  message: type,
  ...(job ? { job, subject: `src/${job}.js S1` } : {}),
});

test("a run without a saved result still tells what its log knows", () => {
  const jobs = jobsFromEvents([
    at(0, "sonar", "queue"),
    at(1, "crew", "needs-you", "a"),
    at(2, "planner", "plan", "b"),
    at(3, "tirion", "start", "b"),
    at(4, "tirion", "start", "b"),
  ]);
  assert.deepEqual(
    jobs.map(({ path, rule, outcome, tries }) => [path, rule, outcome, tries]),
    [
      ["src/a.js", "S1", "needs-you", 0],
      ["src/b.js", "S1", null, 2],
    ],
  );
});

test("the timeline gives each stretch of time to the agent that ended it", () => {
  const segments = workSegments([
    at(0, "sonar", "queue"),
    at(5, "planner", "plan", "a"),
    at(6, "tirion", "start", "a"),
    at(60, "tirion", "change", "a"),
    at(70, "checks", "refused", "a"),
    at(80, "crew", "waiting"),
    at(200, "crew", "restart"),
    at(210, "sonar", "gate", "a"),
  ]);
  assert.deepEqual(
    segments.map(({ lane, from, to, refused }) => [lane, from / 1000, to / 1000, refused]),
    [
      ["planner", 0, 5, false],
      ["tirion", 6, 60, false],
      ["checks", 60, 70, true],
      ["gate", 200, 210, false],
    ],
  );
});

test("the dashboard shows a night, only to this computer and only what belongs to it", async (t) => {
  const root = tempDir(t);
  const { baseUrl } = await startWorld(t);
  const runDir = join(root, "run");
  const report = () =>
    JSON.stringify({ headline: "</script><b>hi", best_catch: "None", went_wrong: "Nothing" });
  const models = fakeModels({ report });
  // Stands in for the built app, so that this test needs no build.
  const pageDir = join(root, "page");
  mkdirSync(join(pageDir, "assets"), { recursive: true });
  writeFileSync(join(pageDir, "index.html"), "<body><!--data--></body>");
  writeFileSync(join(pageDir, "assets/app.js"), "run()");
  writeFileSync(join(pageDir, "notes.txt"), "not for the browser");
  const { url, server } = await startDashboard(runDir, 0, pageDir);
  t.after(() => server.close());
  assert.equal((await fetch(url)).status, 503);
  assert.equal(await (await fetch(`${url}assets/app.js`)).text(), "run()");

  const state = await makeNight({ baseUrl, runDir, origin: makeRepo(root), models }).work();
  const page = await fetch(url);
  const html = await page.text();
  assert.match(page.headers.get("content-security-policy") ?? "", /default-src 'none'/);
  assert.match(html, /<script type="application\/json" id="data">\{"runs":/);
  assert.ok(!html.includes("</script><b>"));

  // A second run beside it, which stopped before it saved a result.
  cpSync(runDir, join(root, "older"), { recursive: true });
  rmSync(join(root, "older", "state.json"));
  const saved = async (name: string) =>
    (await (await fetch(`${url}api/runs?run=${name}`)).json()) as {
      runs: { name: string }[];
      run: Run;
    };
  const { runs, run } = await saved("run");
  assert.deepEqual(
    runs.map(({ name }) => name),
    ["run", "older"],
  );
  assert.deepEqual(
    run.details.jobs.map(({ id, outcome, why }) => [id, outcome, why]),
    state.jobs.map(({ id, outcome, why }) => [id, outcome, why]),
  );
  assert.match(run.details.settings, /^target:\n {2}repo: /);
  const older = (await saved("older")).run.details;
  assert.equal(older.usd, null);
  assert.equal(older.jobs.length, state.jobs.length);

  const status = async (path: string) => (await fetch(url + path)).status;
  const id = state.jobs[1]?.id;
  const fix = await fetch(`${url}api/reasoning?job=${id}&try=1`);
  assert.match(((await fix.json()) as { diff: string }).diff, /^diff --git /);
  assert.equal(await status("notes.txt"), 404);
  assert.equal(await status("assets/..%2F..%2Fstate.json"), 404);
  assert.equal(await status(`api/reasoning?job=${id}&try=2`), 404);
  assert.equal(await status("api/reasoning?job=..%2F..&try=1"), 404);
  assert.equal(await status("api/runs?run=.."), 404);
  assert.equal(await status("state.json"), 404);
  assert.equal((await fetch(url, { method: "POST" })).status, 405);

  const other = await new Promise((resolve) => {
    request(url, { headers: { host: "evil.example:80" } }, (answer) => {
      answer.resume();
      resolve(answer.statusCode);
    }).end();
  });
  assert.equal(other, 403);
});

test("a dashboard that was never built says how to build it", async (t) => {
  await assert.rejects(startDashboard(tempDir(t), 0, tempDir(t)), /npm run build/);
});
