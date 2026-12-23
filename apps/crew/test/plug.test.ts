import assert from "node:assert/strict";
import { test } from "node:test";
import { PLUGS, playNight, problemsOf } from "./plug/simulated.ts";

test("wherever the plug is pulled, the night ends as if nothing happened", {
  concurrency: true,
}, async (t) => {
  const calm = await playNight();
  assert.equal(calm.state.jobs.filter((job) => job.outcome === "closed").length, 2);
  await Promise.all(
    PLUGS.map((plug) =>
      t.test(plug.name, async () => {
        const night = await playNight(plug);
        assert.deepEqual(problemsOf(night, calm, plug.step), []);
      }),
    ),
  );
});

test("the comparison notices a repeated step and a half edit", async () => {
  const calm = await playNight();
  const state = { ...calm.state, restarts: [{ lastSeen: "", at: "", step: "" }] };
  const again = { ...calm.started, skeptic: 3 };
  const bad = { ...calm, state, merges: 3, started: again, tirionSaw: ["half an ed"] };
  assert.deepEqual(problemsOf(bad, calm, "merge"), [
    "merges: 3 instead of 2",
    "skeptic started: 3 instead of 2",
    "half edits that Tirion found: 1 instead of 0",
  ]);
});
