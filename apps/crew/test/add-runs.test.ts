import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { addRuns, sharedRuns } from "../src/cli/add-runs.ts";
import { gitEnv } from "../src/integrations/git.ts";
import { exec } from "../src/platform/exec.ts";
import { createRedactor } from "../src/platform/redact.ts";
import { makeRepo, tempDir } from "./helpers.ts";

const redact = createRedactor({}, "/Users/someone");

function setUp(t: TestContext) {
  const repo = makeRepo(tempDir(t));
  const runs = join(repo, "runs");
  const write = (name: string, text = "fine\n") => {
    mkdirSync(dirname(join(runs, name)), { recursive: true });
    writeFileSync(join(runs, name), text);
  };
  writeFileSync(join(repo, ".gitignore"), "runs/\n");
  write("done/state.json", '{"endedAt":5}');
  const staged = () =>
    execFileSync("/usr/bin/git", ["diff", "--cached", "--name-only"], {
      cwd: repo,
      env: gitEnv(),
      encoding: "utf8",
    })
      .split("\n")
      .filter(Boolean);
  return { runs, write, staged };
}

test("only the useful files of finished runs are added", async (t) => {
  const { runs, write, staged } = setUp(t);
  write("done/report.md");
  write("done/plug-test.md");
  write("done/jobs/a/try-1/change.diff");
  write("done/screenshots/x.png");
  for (const name of ["slack.json", "crew.pid", "code/report.md", "jobs/a/copy/x.js"]) {
    write(`done/${name}`);
  }
  write("done/jobs/a/try-1/files/x.js");
  symlinkSync("/etc/hosts", join(runs, "done/night-shift.log"));
  write("running/state.json", '{"endedAt":null}');
  write("broken/events.jsonl");

  assert.deepEqual(await sharedRuns(runs, exec), []);
  assert.deepEqual(await addRuns(runs, redact, exec), ["done"]);
  assert.deepEqual(await sharedRuns(runs, exec), ["done"]);
  assert.deepEqual(staged(), [
    "runs/done/jobs/a/try-1/change.diff",
    "runs/done/plug-test.md",
    "runs/done/report.md",
    "runs/done/screenshots/x.png",
    "runs/done/state.json",
  ]);
});

test("one secret or private path keeps every file out", async (t) => {
  const { runs, write, staged } = setUp(t);
  write("done/report.md", `token ghp_${"a".repeat(30)}\n`);
  write("done/jobs/a/try-1/change.diff", "+ /Users/someone/x\n");
  await assert.rejects(
    addRuns(runs, redact, exec),
    /change\.diff\n.*report\.md|report\.md\n.*change\.diff/,
  );
  assert.deepEqual(staged(), []);
});
