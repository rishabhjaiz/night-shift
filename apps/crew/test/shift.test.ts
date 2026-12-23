import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { MAX_ANSWER_TOKENS } from "../src/agents/models.ts";
import { GitHub } from "../src/integrations/github.ts";
import { SonarClient } from "../src/integrations/sonar.ts";
import { TirionUnavailable } from "../src/integrations/tirion.ts";
import { crewPrs, findWork } from "../src/night/open-prs.ts";
import { readEvents } from "../src/storage/run-log.ts";
import { askToStop } from "../src/storage/stop-request.ts";
import { makeRepo, tempDir, testConfig } from "./helpers.ts";
import {
  type Answers,
  answerLimits,
  fakeModels,
  makeNight,
  type NightOptions,
  startWorld,
} from "./world.ts";

type Options = Partial<NightOptions> & { answers?: Answers };

async function setUp(t: TestContext, options: Options = {}) {
  const root = tempDir(t);
  const { world, baseUrl } = await startWorld(t);
  const runDir = join(root, "run");
  const tasks: string[] = [];
  const calls: string[] = [];
  const models = fakeModels(options.answers, calls);
  const all = { baseUrl, runDir, origin: makeRepo(root), tasks, models, ...options };
  const events = () => readEvents(join(runDir, "events.jsonl"));
  return {
    night: makeNight(all),
    again: () => makeNight(all),
    world,
    runDir,
    tasks,
    calls,
    events,
  };
}

const outcomes = (state: { jobs: { outcome: string | null }[] }) =>
  state.jobs.map((j) => j.outcome);

test("a whole night: fixed, merged, confirmed by SonarQube, and reported", async (t) => {
  const { night, world, runDir } = await setUp(t);
  const state = await night.work();
  assert.deepEqual(outcomes(state), ["needs-you", "closed", "closed"]);
  assert.equal(state.stopReason, "no matching issues are left");
  assert.deepEqual([state.before.open, state.after?.open], [3, 1]);
  assert.ok(world.prs.every((pr) => pr.mergeSha && pr.draft));
  assert.match(world.prs[0]?.body ?? "", /In scope/);

  const { reporter = 0, ...others } = state.usdByAgent;
  const byJob = state.jobs.reduce((sum, job) => sum + job.omegaUsd, 0);
  const byAgent = Object.values(others).reduce((sum, usd) => sum + usd, 0);
  assert.ok(reporter > 0 && byJob > 0 && Math.abs(byJob - byAgent) < 1e-9);

  // One message at the start and one at the end, however many jobs there are.
  assert.equal(world.posts.length, 2);
  assert.deepEqual(
    world.posts.map((post) => post.thread_ts),
    [undefined, "ts-1"],
  );
  assert.match(world.posts[0]?.text ?? "", /Night shift started/);
  assert.match(
    world.posts[1]?.text ?? "",
    /Closed 2 issues in 2 batches, Ready for you 0, Needs you 1 issue in 1 batch/,
  );

  const report = readFileSync(join(runDir, "report.md"), "utf8");
  assert.ok(report.indexOf("## Needs you") < report.indexOf("## Closed"));
  assert.match(report, /3 to 1 open issues, gate passed/);
  const dir = join(runDir, "jobs", state.jobs[1]?.id ?? "", "try-1");
  for (const file of ["task.md", "change.diff", "decision.json", "reasoning.md", "pr.json"]) {
    assert.ok(existsSync(join(dir, file)), file);
  }
  assert.match(readFileSync(join(runDir, "traces.json"), "utf8"), /skeptic/);
});

test("with merge: never, green pull requests wait and nothing is merged", async (t) => {
  const { night, world } = await setUp(t, {
    config: (config) => {
      config.merge = "never";
    },
  });
  assert.deepEqual(outcomes(await night.work()), ["needs-you", "ready", "ready"]);
  assert.ok(!world.requests.some((what) => what.endsWith("/merge")));
});

test("--one stays on this computer", async (t) => {
  const { night, world } = await setUp(t, { local: true });
  assert.deepEqual(outcomes(await night.work(true)), ["needs-you", "fixed"]);
  assert.ok(!world.requests.some((what) => /repos|chat|graphql/.test(what)));
});

test("each check that says no sends its reason back to Tirion", async (t) => {
  const { night, world, tasks } = await setUp(t, {
    config: (config) => {
      config.maxRepairTries = 4;
    },
    answers: {
      review: (call) => ({ approve: call > 1, reason: "Renames too much" }),
      skeptic: (call) =>
        call === 1 ? "VERDICT: WRONG\nFLAW: Empty input now throws" : "VERDICT: CORRECT",
    },
    tests: (command, dir) =>
      dir?.includes("try-1") && command === "npm test"
        ? { ok: false, output: "expected 1, got 2" }
        : { ok: true, output: "" },
  });
  const seen: string[] = [];
  world.gate = (_pr, sha) => {
    if (!seen.includes(sha)) seen.push(sha);
    return seen.indexOf(sha) === 0 ? "ERROR" : "OK";
  };
  const state = await night.work(true);
  const job = state.jobs[1];
  assert.deepEqual([job?.outcome, job?.tries], ["closed", 5]);
  assert.deepEqual(
    job?.refusals.map((refusal) => refusal.by),
    ["checks", "reviewer", "skeptic", "sonar"],
  );
  assert.match(tasks[1] ?? "", /expected 1, got 2/);
  assert.match(tasks[2] ?? "", /Renames too much/);
  assert.match(tasks[3] ?? "", /Empty input now throws/);
  assert.match(tasks[4] ?? "", /new_bugs is 1, the limit is 0/);
  assert.equal(world.prs.length, 1);
});

test("a failing gate is never merged, and after 2 repair tries a person is needed", async (t) => {
  const { night, world, tasks } = await setUp(t);
  world.gate = () => "ERROR";
  const state = await night.work(true);
  assert.equal(state.jobs[1]?.outcome, "needs-you");
  assert.match(state.jobs[1]?.why ?? "", /^Not fixed after 3 tries/);
  assert.equal(tasks.length, 3);
  assert.ok(world.prs.every((pr) => pr.mergeSha === null));
});

test("a failed Tirion run is a try, and its change is not tested", async (t) => {
  let tested = 0;
  const { night } = await setUp(t, {
    work: (copy, call) => {
      writeFileSync(join(copy, "src/a.js"), `half ${call}\n`);
      return { ok: call === 2, problem: "stopped" };
    },
    tests: (_command, filesDir) => {
      if (filesDir) tested++;
      return { ok: true, output: "" };
    },
  });
  assert.equal((await night.work(true)).jobs[1]?.tries, 2);
  assert.equal(tested, 2);
});

test("a job the Planner leaves alone is reported, and the next one is taken", async (t) => {
  const { night, tasks } = await setUp(t, {
    answers: { plan: ([job = ""], call) => ({ job, action: call === 1 ? "leave" : "fix" }) },
  });
  assert.deepEqual(outcomes(await night.work()), ["needs-you", "needs-you", "closed"]);
  assert.equal(tasks.length, 1);
});

test("an answer with an unknown job is asked again, at most 3 times", async (t) => {
  const { night, calls } = await setUp(t, {
    answers: { plan: ([job = ""], call) => ({ job: call < 3 ? "s9-x" : job, action: "fix" }) },
  });
  assert.equal((await night.work(true)).jobs[1]?.outcome, "closed");
  assert.equal(calls.filter((name) => name === "planner").length, 3);
});

test("a Planner that gave no usable answer is asked again from the start", async (t) => {
  const { night, calls } = await setUp(t, {
    answers: { plan: ([job = ""], call) => (call <= 3 ? '{"job": "' : { job, action: "fix" }) },
  });
  assert.equal((await night.work(true)).jobs[1]?.outcome, "closed");
  assert.equal(calls.filter((name) => name === "planner").length, 4);
  assert.ok(answerLimits.length > 0 && answerLimits.every((n) => n === MAX_ANSWER_TOKENS));
});

test("a Reviewer without a usable answer is never a yes", async (t) => {
  const { night, world } = await setUp(t, { answers: { review: () => "looks fine!" } });
  const state = await night.work(true);
  assert.notEqual(state.jobs[1]?.outcome, "closed");
  assert.equal(world.prs.length, 0);
});

test("a Skeptic that can't be reached is asked again and never counts as a yes", async (t) => {
  const { night, world } = await setUp(t, {
    answers: {
      skeptic: () => {
        throw new Error("overloaded");
      },
    },
  });
  const state = await night.work();
  assert.deepEqual(outcomes(state), ["needs-you", "error", "error"]);
  assert.equal(world.prs.length, 0);
});

test("a Skeptic that names no case, or only repeats the question, is no judgement", async (t) => {
  for (const answer of [
    "VERDICT: UNCERTAIN",
    "VERDICT: CORRECT  |  VERDICT: WRONG  |  VERDICT: UNCERTAIN",
    "Fine!",
  ]) {
    const { night, world } = await setUp(t, { answers: { skeptic: () => answer } });
    assert.equal((await night.work(true)).jobs[1]?.outcome, "error", answer);
    assert.equal(world.prs.length, 0);
  }
});

test("when Tirion is down for a while, the job waits and nothing is counted", async (t) => {
  let calls = 0;
  const { night } = await setUp(t, {
    tirion: async (task) => {
      task.beforeStart("0123456789abcdef");
      if (++calls === 1) {
        task.neverStarted?.();
        throw new TirionUnavailable("Tirion could not work: no connection");
      }
      writeFileSync(join(task.copy, "src/a.js"), "one\nfixed\n");
      return { ok: true, problem: "", decision: null, usage: null, session: null };
    },
  });
  const state = await night.work(true);
  assert.equal(state.jobs[1]?.outcome, "closed");
  assert.deepEqual([state.tirionRuns, state.tirionUnknown], [1, 1]);
});

test("nothing starts when the tests already fail", async (t) => {
  const { night, tasks } = await setUp(t, { tests: () => ({ ok: false, output: "broken" }) });
  await assert.rejects(night.work(), /already fails before any change:\nbroken/);
  assert.equal(tasks.length, 0);
});

test("the limit on Tirion runs is hard, also in the middle of a job", async (t) => {
  const { night, tasks, world } = await setUp(t, {
    work: () => ({}),
    config: (config) => {
      config.budget.tirionRuns = 2;
    },
  });
  const state = await night.work();
  assert.equal(tasks.length, 2);
  assert.match(state.stopReason ?? "", /limit of 2 Tirion runs/);
  assert.match(JSON.stringify(world.posts.at(-1)?.blocks), /limit of 2 Tirion runs/);
});

test("the Omega budget is hard, and the night still ends with a plain report", async (t) => {
  const { night, runDir, calls } = await setUp(t, {
    config: (config) => {
      config.budget.omegaUsd = 0.0001;
    },
  });
  const state = await night.work();
  assert.match(state.stopReason ?? "", /Omega budget/);
  assert.deepEqual(calls, []);
  assert.ok(existsSync(join(runDir, "report.md")));
});

test("no new job starts after the time is up", async (t) => {
  const { night, calls } = await setUp(t, {
    config: (config) => {
      config.stopAfterMs = 0;
    },
  });
  const state = await night.work();
  assert.equal(state.stopReason, "the time is up");
  assert.ok(!calls.includes("planner"));
});

test("a night that is asked to stop finishes its batch and reports", async (t) => {
  const setup: { runDir: string } = { runDir: "" };
  const { night, runDir, tasks, world } = await setUp(t, {
    work: (copy) => {
      askToStop(setup.runDir);
      writeFileSync(join(copy, "src/a.js"), "one\nfixed\n");
      return {};
    },
  });
  setup.runDir = runDir;
  const state = await night.work();
  assert.equal(tasks.length, 1);
  // The first file is protected, so it is set aside.
  assert.deepEqual(outcomes(state), ["needs-you", "closed"]);
  assert.equal(state.stopReason, "someone asked for it in Slack");
  assert.match(JSON.stringify(world.posts.at(-1)), /Night shift finished.*asked for it in Slack/);
});

test("a night that waits for a service stops waiting when it is asked to stop", async (t) => {
  const setup: { runDir: string } = { runDir: "" };
  const { night, runDir, calls } = await setUp(t, {
    tirion: async () => {
      askToStop(setup.runDir);
      throw new Error("fetch failed");
    },
  });
  setup.runDir = runDir;
  const state = await night.work();
  // The first file is protected, so it is set aside.
  assert.deepEqual(outcomes(state), ["needs-you", "error"]);
  assert.equal(state.stopReason, "someone asked for it in Slack");
  assert.equal(calls.filter((name) => name === "planner").length, 1);
});

test("what a next night would work on leaves out issues with a pull request", async (t) => {
  const { world, baseUrl } = await startWorld(t);
  const sonar = new SonarClient("token", { baseUrl });
  const github = new GitHub("token", "me/app", { baseUrl, retryMs: 1 });
  const body = "(https://sonarcloud.io/project/issues?id=me_app&open=k1)";
  const pr = { title: "", draft: true, mergeSha: null, body };
  world.prs.push({ ...pr, number: 8, branch: "mine" });
  world.prs.push({ ...pr, number: 9, branch: "nocturnal-workers/s1-2025" });
  const prs = await crewPrs(github);
  assert.deepEqual(
    prs.map(({ number }) => number),
    [9],
  );
  const all = await findWork(testConfig(), sonar, null);
  const free = await findWork(testConfig(), sonar, prs);
  assert.equal(all.inPr, null);
  assert.equal(free.inPr, 1);
  assert.equal(free.jobs.length, all.jobs.length - 1);
  const keys = all.jobs.flatMap((job) => job.issues.map((issue) => issue.key));
  const none = await findWork(testConfig(), sonar, prs, new Set(keys));
  assert.deepEqual([none.jobs.length, none.inPr, none.alone], [0, 1, keys.length - 1]);
});

test("when main breaks after a merge, the crew stops merging and says so", async (t) => {
  const { night, world } = await setUp(t);
  world.ci = (sha) => (sha.startsWith("merge") ? "failure" : "success");
  const state = await night.work();
  assert.deepEqual(outcomes(state), ["needs-you", "closed", "ready"]);
  assert.match(state.mergingStopped ?? "", /CI failed on main/);
  assert.match(JSON.stringify(world.posts.at(-1)?.blocks), /No more merges: CI failed on main/);
});

test("a green pull request that would turn main red with copied lines is not merged", async (t) => {
  // The numbers of ghostfolio's pull request 13. SonarQube passed it, and then main failed at 8.2%.
  const { night, world, events } = await setUp(t);
  world.mainLines = { lines: 90, copied: 0 };
  world.prLines = (number) => ({ lines: 8, copied: number === 1 ? 8 : 0 });
  const state = await night.work();
  // The next one has no copies, so it is merged as always.
  assert.deepEqual(outcomes(state), ["needs-you", "ready", "closed"]);
  assert.deepEqual(
    world.prs.map((pr) => pr.mergeSha),
    [null, "merge2"],
  );
  assert.match(state.jobs[1]?.why ?? "", /Not merged: on main, 8\.2% .* allows 3%/);
  assert.equal(state.mergingStopped, null);
  assert.equal(events().filter((event) => event.type === "not-merged").length, 1);
});

test("small pull requests are added up, until the next one would be too much", async (t) => {
  const { night, world } = await setUp(t);
  world.mainLines = { lines: 100, copied: 0 };
  world.prLines = () => ({ lines: 3, copied: 2 });
  // 2 of 103 is allowed. 4 of 106 is not.
  assert.deepEqual(outcomes(await night.work()), ["needs-you", "closed", "ready"]);
});

test("copies don't stop a merge when main is over the limit already or has none", async (t) => {
  const red = await setUp(t);
  red.world.mainLines = { lines: 10, copied: 9 };
  assert.deepEqual(outcomes(await red.night.work(true)), ["needs-you", "closed"]);

  const free = await setUp(t);
  free.world.copyLimit = null;
  free.world.prLines = () => ({ lines: 8, copied: 8 });
  assert.deepEqual(outcomes(await free.night.work(true)), ["needs-you", "closed"]);
});

test("when an answer gets lost, no second pull request or merge is made", async (t) => {
  for (const lost of [/^POST .*\/pulls$/, /^PUT .*\/merge$/, /^POST .*\/git\/refs$/]) {
    const { night, world } = await setUp(t);
    world.loseAnswerTo = lost;
    const state = await night.work(true);
    assert.deepEqual(outcomes(state), ["needs-you", "closed"], String(lost));
    assert.equal(world.prs.length, 1);
    assert.equal(world.requests.filter((what) => what.endsWith("/merge")).length, 1);
    assert.equal(state.tirionRuns, 1);
  }
});

test("an issue that stays open after the merge is not called closed", async (t) => {
  const { night, world } = await setUp(t);
  world.closesIssues = false;
  assert.equal((await night.work(true)).jobs[1]?.outcome, "needs-you");
});

test("Slack being down never stops the night, and the messages stay in order", async (t) => {
  const { night, world, runDir } = await setUp(t);
  world.slackDown = true;
  const state = await night.work();
  assert.deepEqual(outcomes(state), ["needs-you", "closed", "closed"]);
  const box = JSON.parse(readFileSync(join(runDir, "slack.json"), "utf8"));
  assert.match(box.messages[0].text, /Night shift started/);
  assert.match(box.messages.at(-1).text, /Night shift finished/);
});

test("a second night leaves issues alone that have an open pull request", async (t) => {
  const { night, world, tasks } = await setUp(t);
  world.branches.set("x", "x");
  const link = "(https://sonarcloud.io/project/issues?id=me_app&open=k1)";
  const old = { title: "", draft: true, mergeSha: null };
  // Someone else's pull request that names the other issue changes nothing.
  world.prs.push({ ...old, number: 8, branch: "mine", body: link.replace("k1", "k2") });
  world.prs.push({ ...old, number: 9, branch: "nocturnal-workers/s1-2025", body: link });
  const state = await night.work();
  assert.equal(tasks.length, 1);
  const skipped = state.jobs.find((job) => job.rule.endsWith("S1"));
  assert.equal(skipped?.outcome, "has-pr");
  assert.match(skipped?.why ?? "", /open already/);
});

/** The first night leaves everything alone. `later` is another night next to it. */
async function afterLeaving(t: TestContext) {
  const root = tempDir(t);
  const { world, baseUrl } = await startWorld(t);
  world.issues = [{ key: "k1", path: "src/a.js", rule: "javascript:S1" }];
  const origin = makeRepo(root);
  const night = (name: string, answers: Answers = {}, options: Partial<NightOptions> = {}) => {
    const calls: string[] = [];
    const models = fakeModels(answers, calls);
    const runDir = join(root, "runs", name);
    mkdirSync(runDir, { recursive: true });
    return {
      calls,
      runDir,
      work: () => makeNight({ baseUrl, runDir, origin, models, ...options }).work(),
    };
  };
  const leave: Answers = { plan: ([job = ""]) => ({ job, action: "leave" }) };
  assert.deepEqual(outcomes(await night("1", leave).work()), ["needs-you"]);
  return { world, night, origin, root };
}

test("what the Planner left alone is remembered in every later night, with the reason", async (t) => {
  const { night } = await afterLeaving(t);
  // The third night learns it from the first one, since nobody was asked in the second.
  for (const name of ["2", "3"]) {
    const { calls, work } = night(name);
    const state = await work();
    assert.deepEqual(outcomes(state), ["left-alone"]);
    assert.match(state.jobs[0]?.why ?? "", /^Left alone since the night of .* It helps$/);
    assert.equal(calls.includes("planner"), false);
  }
});

test("the Planner looks at a new issue in the same file, and at everything when the code changes", async (t) => {
  const { night, origin, world } = await afterLeaving(t);
  world.issues.push({ key: "k2", path: "src/a.js", rule: "javascript:S1" });
  assert.deepEqual(outcomes(await night("2", {}, { local: true }).work()), ["left-alone", "fixed"]);
  world.issues.pop();
  writeFileSync(join(origin, "src/a.js"), "something new\n");
  execFileSync("git", [
    "-C",
    origin,
    "-c",
    "user.name=t",
    "-c",
    "user.email=t@t",
    "commit",
    "-qam",
    "x",
  ]);
  assert.deepEqual(outcomes(await night("3", {}, { local: true }).work()), ["fixed"]);
});

test("a remembered file doesn't keep the others of its rule from being fixed", async (t) => {
  const { night, world } = await afterLeaving(t);
  world.issues.push({ key: "k2", path: "keep.js", rule: "javascript:S1" });
  assert.deepEqual(outcomes(await night("2", {}, obedient()).work()), ["left-alone", "closed"]);
});

test("a fix that failed is not remembered, and neither is another project", async (t) => {
  const { night, root } = await afterLeaving(t);
  const runs = join(root, "runs");
  const file = join(runs, "1", "state.json");
  const saved = JSON.parse(readFileSync(file, "utf8"));
  const asked = async (name: string, state: object | string) => {
    writeFileSync(file, typeof state === "string" ? state : JSON.stringify(state));
    const { calls, work } = night(name, {}, { local: true });
    await work();
    rmSync(join(runs, name), { recursive: true });
    return calls.includes("planner");
  };
  assert.equal(await asked("2", saved), false);
  assert.equal(await asked("2", { ...saved, project: "other" }), true);
  assert.equal(await asked("2", { ...saved, jobs: [{ ...saved.jobs[0], tries: 3 }] }), true);
  // A broken file of an old night never stops a new one.
  assert.equal(await asked("2", "{"), true);
});

const batch = (rule: string, ...paths: string[]) =>
  paths.map((path, i) => ({ key: `b${i}`, path, rule }));

/** A Tirion that changes exactly the files its task names. */
function obedient(): Pick<NightOptions, "tasks" | "work"> & { tasks: string[] } {
  const tasks: string[] = [];
  return {
    tasks,
    work: (copy, call) => {
      for (const path of ["src/a.js", "keep.js"]) {
        if (!tasks.at(-1)?.includes(`- \`${path}\``)) continue;
        writeFileSync(join(copy, path), `fixed ${call}\n`);
      }
      return {};
    },
  };
}

test("one pull request fixes a rule in several files", async (t) => {
  const { night, world } = await setUp(t, obedient());
  world.issues = batch("javascript:S1", "src/a.js", "keep.js");
  const state = await night.work();
  assert.deepEqual(outcomes(state), ["closed"]);
  assert.deepEqual(state.jobs[0]?.paths, ["keep.js", "src/a.js"]);
  assert.equal(world.prs.length, 1);
  assert.equal(world.prs[0]?.title, "fix: S1 in keep.js and 1 more file");
  assert.equal(world.closed.size, 2);
});

test("a batch that keeps failing is split, and each file is tried alone", async (t) => {
  const { night, world } = await setUp(t, obedient());
  world.issues = batch("javascript:S1", "src/a.js", "keep.js");
  world.gate = (number) => (number === 1 ? "ERROR" : "OK");
  const state = await night.work();
  assert.deepEqual(outcomes(state), ["split", "closed", "closed"]);
  assert.match(state.jobs[0]?.why ?? "", /^Each file is tried alone/);
  assert.deepEqual(
    world.prs.map((pr) => [pr.closed === true, pr.mergeSha !== null]),
    [
      [true, false],
      [false, true],
      [false, true],
    ],
  );
});

test("a batch the Planner leaves alone is split too, so one false alarm costs one file", async (t) => {
  const { night, world } = await setUp(t, {
    ...obedient(),
    answers: { plan: ([job = ""], call) => ({ job, action: call <= 2 ? "leave" : "fix" }) },
  });
  world.issues = batch("javascript:S1", "src/a.js", "keep.js");
  assert.deepEqual(outcomes(await night.work()), ["split", "needs-you", "closed"]);
});

test("a fix for a risky rule is never merged by the crew", async (t) => {
  const { night, world } = await setUp(t);
  world.issues = batch("typescript:S2871", "src/a.js");
  const state = await night.work();
  assert.deepEqual(outcomes(state), ["ready"]);
  assert.match(state.jobs[0]?.why ?? "", /never merges fixes for this rule/);
  assert.ok(!world.requests.some((what) => what.endsWith("/merge")));
});

test("a rule that keeps failing has to wait for the others", async (t) => {
  const { night, world } = await setUp(t, {
    answers: { review: () => ({ approve: false, reason: "No" }) },
    config: (config) => {
      config.maxRepairTries = 0;
    },
  });
  // 40 issues in one file are 4 jobs.
  const many = Array.from({ length: 40 }, (_, i) => ({ key: `m${i}`, path: "src/a.js" }));
  world.issues = [
    ...many.map((issue) => ({ ...issue, rule: "javascript:S1" })),
    { key: "other", path: "src/a.js", rule: "javascript:S2" },
  ];
  const rules = (await night.work()).jobs.map((job) => job.rule.slice(-2));
  assert.deepEqual(rules, ["S1", "S1", "S1", "S2", "S1"]);
});

test("a project without CI on main doesn't make the crew wait for it", async (t) => {
  const { night, world } = await setUp(t);
  world.ciOnMain = false;
  assert.equal((await night.work(true)).jobs[1]?.outcome, "closed");
});
