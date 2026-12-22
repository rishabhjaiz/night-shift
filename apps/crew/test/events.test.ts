import assert from "node:assert/strict";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createRedactor } from "../src/platform/redact.ts";
import { RunLog, readEvents } from "../src/storage/run-log.ts";
import { tempDir } from "./helpers.ts";

const env = { SONAR_TOKEN: "my-very-secret-value", SONAR_PROJECT_KEY: "me_app_key" };
const redact = createRedactor(env, "/Users/someone");
const now = () => new Date(2026, 11, 23, 2, 16, 5);

test("each event is one JSON line and one readable line", (t) => {
  const dir = tempDir(t);
  const log = new RunLog(dir, redact, now);
  log.add({ agent: "tirion", type: "change", subject: "src/a.js S1", message: "change ready" });
  assert.equal(
    readFileSync(join(dir, "night-shift.log"), "utf8"),
    "2026-12-23 02:16:05 tirion    src/a.js S1  change ready\n",
  );
  assert.equal(readEvents(join(dir, "events.jsonl"))[0]?.seq, 1);
});

test("secrets, token shapes and the home folder never reach a file", (t) => {
  const dir = tempDir(t);
  const token = `ghp_${"a1".repeat(18)}`;
  new RunLog(dir, redact, now).add({
    agent: "crew",
    type: "error",
    message: `my-very-secret-value in /Users/someone/x for me_app_key`,
    data: { deep: [{ token }] },
  });
  for (const file of ["events.jsonl", "night-shift.log"]) {
    const text = readFileSync(join(dir, file), "utf8");
    assert.doesNotMatch(text, /very-secret|ghp_|someone/);
    assert.match(text, /\[removed\] in ~\/x for me_app_key/);
  }
});

test("text from outside can't add lines or control the terminal", (t) => {
  const dir = tempDir(t);
  new RunLog(dir, redact, now).add({
    agent: "crew",
    type: "x",
    message: "one\n2026-12-23 fake\u001b[2J\u202Eend",
  });
  const text = readFileSync(join(dir, "night-shift.log"), "utf8");
  assert.equal(text.split("\n").length, 2);
  assert.match(text, /one 2026-12-23 fake end\n$/);
});

test("half a line after a crash is dropped and the numbers continue", (t) => {
  const dir = tempDir(t);
  const file = join(dir, "events.jsonl");
  new RunLog(dir, redact, now).add({ agent: "crew", type: "a", message: "first" });
  appendFileSync(file, '{"seq":2,"mess');
  assert.equal(readEvents(file).length, 1);
  new RunLog(dir, redact, now).add({ agent: "crew", type: "b", message: "second" });
  assert.deepEqual(
    readEvents(file).map((event) => [event.seq, event.message]),
    [
      [1, "first"],
      [2, "second"],
    ],
  );
});
