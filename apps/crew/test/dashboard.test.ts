import assert from "node:assert/strict";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import type { IssuesAnswer, JobResult, Run } from "@nocturnal-workers/contract";
import { IssueBoard, type LoadIssues } from "../src/dashboard/open-issues.ts";
import { SavedRuns } from "../src/dashboard/saved-runs.ts";
import { startDashboard } from "../src/dashboard/server.ts";
import { writeSite } from "../src/dashboard/site.ts";
import { jobsFromEvents, workSegments } from "../src/dashboard/timeline.ts";
import { makeJobs } from "../src/domain/job.ts";
import { HAS_PR } from "../src/domain/night.ts";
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
    jobs.map(({ paths, rule, outcome, tries }) => [paths[0], rule, outcome, tries]),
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
  writeFileSync(join(pageDir, "assets/owl.webp"), "owl");
  writeFileSync(join(pageDir, "notes.txt"), "not for the browser");
  let asked = 0;
  const issue = { line: 1, message: "Fix <me>", severity: "HIGH" } as const;
  const issues = async () => {
    asked += 1;
    const all = ["a", "b"].map((key) => ({ ...issue, key, path: `src/${key}.js`, rule: "js:S1" }));
    return {
      project: "me_app",
      total: 3,
      skipped: 1,
      jobs: makeJobs(all),
      names: new Map([["js:S1", "Fix it"]]),
    };
  };
  const { url, server } = await startDashboard({ root, current: "run", port: 0, issues, pageDir });
  t.after(() => server.close());
  const before = await fetch(`${url}api/runs`);
  assert.deepEqual(await before.json(), { runs: [], run: null });
  assert.equal((await fetch(url)).status, 200);
  assert.equal(await (await fetch(`${url}assets/app.js`)).text(), "run()");
  const picture = await fetch(`${url}assets/owl.webp`);
  assert.equal(picture.headers.get("content-type"), "image/webp");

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

  assert.equal(run.summary.finished, true);
  assert.match(run.details.brief?.headline ?? "", /hi$/);

  // Open issues are asked for once, however often the page asks.
  const open = async () => (await (await fetch(`${url}api/issues`)).json()) as IssuesAnswer;
  const [first] = await Promise.all([open(), open()]);
  assert.equal(asked, 1);
  assert.equal(first.problem, null);
  assert.deepEqual(
    first.list?.rules.map(({ key, name, batches }) => [key, name, batches]),
    [["js:S1", "Fix it", 1]],
  );
  assert.deepEqual(
    first.list?.rules[0]?.files.map(({ path, issues: found }) => [path, found]),
    ["a", "b"].map((key) => [`src/${key}.js`, [{ key, line: 1, message: "Fix <me>" }]]),
  );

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
  await assert.rejects(
    startDashboard({
      ...{ root: tempDir(t), current: null, port: 0, pageDir: tempDir(t) },
      issues: async () => ({ project: "", total: 0, skipped: 0, jobs: [], names: new Map() }),
    }),
    /npm run build/,
  );
});

test("open issues show the crew's last result, and stay when SonarQube is away", async () => {
  const issue = { line: 1, message: "m", severity: "HIGH", path: "a.js", rule: "js:S1" } as const;
  const jobs = makeJobs([{ ...issue, key: "k" }]);
  const list = { project: "p", total: 1, skipped: 0, jobs, names: new Map<string, string>() };
  const answers = [async () => list, async () => Promise.reject(new Error("SonarQube is away"))];
  const board = new IssueBoard(() => (answers.shift() as LoadIssues)(), 0);
  const last: JobResult = { run: "r", running: false, outcome: "ready", pr: null };
  const results = new Map([["k", last]]);
  assert.deepEqual((await board.read(results)).list?.rules[0]?.files[0]?.last, last);
  const away = await board.read(new Map());
  assert.equal(away.problem, "SonarQube is away");
  assert.equal(away.list?.rules.length, 1);
  assert.equal(away.list?.rules[0]?.files[0]?.last, null);
});

test("a run from before batches still shows its file, and results are found by issue", async (t) => {
  const root = tempDir(t);
  const { baseUrl } = await startWorld(t);
  const runDir = join(root, "run");
  await makeNight({ baseUrl, runDir, origin: makeRepo(root) }).work();
  const file = join(runDir, "state.json");
  const state = JSON.parse(readFileSync(file, "utf8"));
  for (const job of state.jobs) {
    job.path = job.paths[0];
    delete job.paths;
  }
  writeFileSync(file, JSON.stringify(state));
  const runs = new SavedRuns(root);
  assert.deepEqual(runs.get("run")?.details.jobs[1]?.paths, ["src/a.js"]);
  assert.equal(runs.results().get("k1")?.outcome, "closed");

  // The next night left the issue out. The result with the pull request still counts.
  const [, job] = state.jobs;
  const next = { ...state, jobs: [{ ...job, outcome: "needs-you", why: HAS_PR }] };
  cpSync(runDir, join(root, "run-2"), { recursive: true });
  writeFileSync(join(root, "run-2", "state.json"), JSON.stringify(next));
  const later = new SavedRuns(root);
  assert.equal(later.get("run-2")?.details.jobs[0]?.outcome, "has-pr");
  assert.equal(later.results().get("k1")?.run, "run");
  const known = { ...state, jobs: [{ ...job, outcome: "left-alone" }] };
  writeFileSync(join(root, "run-2", "state.json"), JSON.stringify(known));
  assert.equal(new SavedRuns(root).results().get("k1")?.run, "run");
});

test("a restart names the step the crew went on with, as its log says", async (t) => {
  const root = tempDir(t);
  const { baseUrl } = await startWorld(t);
  const runDir = join(root, "run");
  await makeNight({ baseUrl, runDir, origin: makeRepo(root) }).work();
  const file = join(runDir, "state.json");
  const state = JSON.parse(readFileSync(file, "utf8"));
  const at = (minute: number) => `2030-01-01T00:0${minute}:00.000Z`;
  // The second one was stopped again before the log could name a step.
  state.restarts = [1, 3, 5].map((minute) => ({
    lastSeen: at(minute - 1),
    at: at(minute),
    step: "x",
  }));
  writeFileSync(file, JSON.stringify(state));
  const goesOn = (minute: number, step: string) =>
    `${JSON.stringify({ seq: minute, time: at(minute), agent: "crew", type: "continue", message: `Going on with step "${step}"` })}\n`;
  appendFileSync(join(runDir, "events.jsonl"), goesOn(2, "fix") + goesOn(6, "gate"));
  assert.deepEqual(new SavedRuns(root).get("run")?.details.restarts, [
    { lastSeen: at(0), at: at(1), next: "fix" },
    { lastSeen: at(2), at: at(3), next: null },
    { lastSeen: at(4), at: at(5), next: "gate" },
  ]);
});

test("the site has the same answers as files, only of the nights it may show", async (t) => {
  const root = tempDir(t);
  const { baseUrl } = await startWorld(t);
  const runs = join(root, "runs");
  const models = fakeModels();
  const options = { baseUrl, runDir: join(runs, "night"), origin: makeRepo(root), models };
  const state = await makeNight(options).work();
  cpSync(join(runs, "night"), join(runs, "private"), { recursive: true });
  const secret = `ghp_${"a1".repeat(18)}`;
  const id = state.jobs[1]?.id ?? "";
  writeFileSync(join(runs, "night/jobs", id, "try-1/reasoning.json"), JSON.stringify([secret]));

  const pageDir = join(root, "page");
  mkdirSync(pageDir);
  writeFileSync(join(pageDir, "index.html"), "<head><!--saved-copy--></head><!--data-->");
  writeFileSync(join(pageDir, "app.js"), "run()");
  const out = join(root, "site");
  mkdirSync(out);
  writeFileSync(join(out, "old.js"), "from the last time");
  const issues = async () => {
    const all = state.jobs.flatMap((job) =>
      job.issues.map((key) => ({ key, line: 1, message: "m", severity: "HIGH" as const })),
    );
    const jobs = makeJobs(all.map((issue) => ({ ...issue, path: "src/a.js", rule: "js:S1" })));
    return { project: "me_app", total: all.length, skipped: 0, jobs, names: new Map() };
  };
  const site = { root: runs, names: ["night"], out, issues, pageDir };
  assert.deepEqual(await writeSite(site), ["night"]);

  const read = (path: string) => readFileSync(join(out, path), "utf8");
  assert.match(read("index.html"), /Content-Security-Policy.*name="saved-copy".*id="data"/s);
  assert.equal(read("app.js"), "run()");
  assert.ok(!existsSync(join(out, "old.js")));
  const { run } = JSON.parse(read("api/runs/night.json")) as { run: Run };
  assert.equal(run.details.jobs.length, state.jobs.length);
  assert.ok(!existsSync(join(out, "api/runs/private.json")));
  assert.match(read(`api/reasoning/night/${id}/1.json`), /\[removed\]/);
  const { list } = JSON.parse(read("api/issues.json")) as IssuesAnswer;
  assert.ok(list?.rules.every(({ files }) => files.every(({ last }) => last?.run === "night")));
});
