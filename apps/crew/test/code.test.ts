import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { CodeBase, gitEnv } from "../src/integrations/git.ts";
import { exec } from "../src/platform/exec.ts";
import { makeRepo, tempDir } from "./helpers.ts";

async function setUp(t: TestContext) {
  const root = tempDir(t);
  const code = await CodeBase.clone(exec, `file://${makeRepo(root)}`, join(root, "code"));
  const copy = join(root, "copy");
  await code.makeCopy(copy);
  return { root, code, copy, filesDir: join(root, "files") };
}

test("a copy has no remote, and an untouched copy has no change", async (t) => {
  const { code, copy, filesDir } = await setUp(t);
  assert.equal(execFileSync("git", ["remote"], { cwd: copy, env: gitEnv() }).toString(), "");
  assert.deepEqual((await code.readChange(copy, filesDir)).files, []);
});

test("edits and new files are found and written out for testing", async (t) => {
  const { code, copy, filesDir } = await setUp(t);
  writeFileSync(join(copy, "src/a.js"), "one\nTWO\n");
  writeFileSync(join(copy, "src/ü b.js"), "new\n");
  const change = await code.readChange(copy, filesDir);
  assert.deepEqual(
    change.files.map(({ path, status, added, removed }) => [path, status, added, removed]),
    [
      ["src/a.js", "M", 1, 1],
      ["src/ü b.js", "A", 1, 0],
    ],
  );
  assert.match(change.diff, /\+TWO/);
  assert.equal(readFileSync(join(filesDir, "src/ü b.js"), "utf8"), "new\n");
  assert.ok(!existsSync(join(filesDir, "keep.js")));
});

test("tricks in the copy's own git folder don't hide a change", async (t) => {
  const { code, copy, filesDir } = await setUp(t);
  writeFileSync(join(copy, "src/a.js"), "changed\n");
  appendFileSync(join(copy, ".git/info/exclude"), "\nsrc/hidden.js\n");
  writeFileSync(join(copy, "src/hidden.js"), "x\n");
  const env = { ...gitEnv(), GIT_AUTHOR_NAME: "x", GIT_AUTHOR_EMAIL: "x@x" };
  const git = (...args: string[]) => execFileSync("git", args, { cwd: copy, env });
  git("update-index", "--assume-unchanged", "src/a.js");
  git("-c", "user.name=x", "-c", "user.email=x@x", "commit", "--allow-empty", "-qam", "x");
  const { files } = await code.readChange(copy, filesDir);
  assert.deepEqual(
    files.map((file) => file.path),
    ["src/a.js", "src/hidden.js"],
  );
});

test("a deleted file, a link and ignored files", async (t) => {
  const { code, copy, filesDir } = await setUp(t);
  rmSync(join(copy, "keep.js"));
  symlinkSync("/etc/passwd", join(copy, "link"));
  mkdirSync(join(copy, "node_modules"));
  writeFileSync(join(copy, "node_modules/x.js"), "ignored");
  const { files } = await code.readChange(copy, filesDir);
  assert.deepEqual(
    files.map((file) => [file.path, file.status, file.newMode]),
    [
      ["keep.js", "D", "000000"],
      ["link", "A", "120000"],
    ],
  );
  assert.ok(!existsSync(join(filesDir, "link")));
});
