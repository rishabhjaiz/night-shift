import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { exec, pickEnv } from "../src/platform/exec.ts";

const env = pickEnv(["PATH"]);

test("a program gets only the environment it is given", async () => {
  process.env.CREW_TEST_SECRET = "x";
  const ran = await exec("sh", ["-c", "env; exit 3"], { env, timeoutMs: 5000 });
  assert.equal(ran.code, 3);
  assert.doesNotMatch(ran.stdout, /CREW_TEST_SECRET/);
});

for (const [name, script, timeoutMs] of [
  ["ends", "sleep 30 & echo $!", 5000],
  ["takes too long", "sleep 30 & echo $!; wait", 300],
] as const) {
  test(`nothing stays behind when a program ${name}`, async () => {
    const ran = await exec("sh", ["-c", script], { env, timeoutMs });
    assert.equal(ran.timedOut, timeoutMs === 300);
    await sleep(100);
    assert.throws(() => process.kill(Number(ran.stdout), 0), /ESRCH/);
  });
}
