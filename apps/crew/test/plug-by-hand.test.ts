import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { plugByHand } from "./plug/by-hand.ts";

/** A folder with one night, and a real process that stands for its crew. */
function start(endedAt: string | null) {
  const root = mkdtempSync(join(tmpdir(), "plug-"));
  const night = join(root, "2026-12-22T19-00-00-000Z");
  mkdirSync(night);
  const crew = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
  writeFileSync(join(night, "crew.pid"), String(crew.pid));
  const jobs = [{ outcome: null, step: "tirion" }];
  writeFileSync(join(night, "state.json"), JSON.stringify({ endedAt, jobs }));
  return { root, crew };
}

test("checking only looks, and pulling the plug kills the crew at once", async () => {
  const { root, crew } = start(null);
  const gone = once(crew, "exit");
  assert.match(
    plugByHand(false, root, () => true),
    /alive.*at the step "tirion"/,
  );
  assert.equal(crew.signalCode, null);
  assert.match(
    plugByHand(true, root, () => true),
    /Plug pulled.*\nGo on with: npm run resume/,
  );
  assert.deepEqual(await gone, [null, "SIGKILL"]);
  assert.match(
    plugByHand(true, root, () => true),
    /The crew is dead/,
  );
});

test("it never kills another program, or anything after the night has ended", (t) => {
  const other = start(null);
  const ended = start("2026-12-22T20:00:00.000Z");
  t.after(() => [other, ended].map(({ crew }) => crew.kill()));
  // The real check: this process is not a crew, although the night has its number.
  assert.match(plugByHand(true, other.root), /The crew is dead/);
  assert.match(
    plugByHand(true, ended.root, () => true),
    /has ended/,
  );
  for (const { crew } of [other, ended]) assert.equal(process.kill(crew.pid ?? 0, 0), true);
});

test("without a night it says how to start one", () => {
  assert.match(plugByHand(true, mkdtempSync(join(tmpdir(), "plug-"))), /npm run try/);
});
