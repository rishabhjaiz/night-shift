import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { NightState } from "../src/domain/night.ts";
import { readEvents } from "../src/storage/run-log.ts";
import { makeRepo, tempDir } from "./helpers.ts";
import { fakeModels, makeNight, startWorld } from "./world.ts";

test("killed in the middle of an edit, the night goes on and repeats nothing", async (t) => {
  const root = tempDir(t);
  const { world, baseUrl } = await startWorld(t);
  const runDir = join(root, "run");
  const origin = makeRepo(root);
  const child = fork(join(import.meta.dirname, "crash-child.ts"), [baseUrl, runDir, origin]);
  await once(child, "message");
  child.kill("SIGKILL");
  await once(child, "exit");

  const saved = () => JSON.parse(readFileSync(join(runDir, "state.json"), "utf8")) as NightState;
  const before = saved();
  assert.equal(before.turnActive, true);
  assert.equal(before.tirionRuns, 2);

  const calls: string[] = [];
  const seen: string[] = [];
  const state = await makeNight({
    baseUrl,
    runDir,
    origin,
    models: fakeModels({}, calls),
    work: (copy, call) => {
      seen.push(readFileSync(join(copy, "src/a.js"), "utf8"));
      writeFileSync(join(copy, "src/a.js"), `one\nfixed ${call}\n`);
      return {};
    },
  }).work();

  // The half edit is gone, and the first try's change is still there to build on.
  assert.equal(seen[0], "one\nfirst try\n");
  // The interrupted job was planned before the crash, so only the second job needs the Planner.
  assert.equal(calls.filter((name) => name === "planner").length, 1);
  assert.deepEqual(
    state.jobs.map((job) => [job.paths[0], job.outcome, job.tries]),
    [
      ["package.json", "needs-you", 0],
      ["src/a.js", "closed", 2],
      ["src/a.js", "closed", 1],
    ],
  );
  assert.equal(state.tirionRuns, 4);
  assert.equal(state.restarts.length, 1);
  assert.ok(state.spend.usd > before.spend.usd);
  assert.equal(world.prs.length, 2);
  // A restart is not worth a message of its own. The last one tells of it.
  assert.equal(world.posts.length, 2);
  assert.deepEqual(
    world.posts.map((post) => post.thread_ts),
    [undefined, "ts-1"],
  );
  assert.match(JSON.stringify(world.posts[1]?.blocks), /Restarted 1 time/);
  assert.ok(readEvents(join(runDir, "events.jsonl")).some((event) => event.type === "continue"));
});
