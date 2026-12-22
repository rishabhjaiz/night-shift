import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createSandbox } from "../../src/integrations/docker.ts";
import { CodeBase } from "../../src/integrations/git.ts";
import { exec } from "../../src/platform/exec.ts";
import { makeRepo, tempDir, testConfig } from "../helpers.ts";

test("commands run on the changed code, without network, as a normal user", async (t) => {
  const root = tempDir(t);
  const code = await CodeBase.clone(exec, `file://${makeRepo(root)}`, join(root, "code"));
  const image = process.env.CREW_TEST_IMAGE ?? testConfig().target.image;
  const target = { ...testConfig().target, image, install: "echo installed > made-by-install" };
  const sandbox = await createSandbox(exec, code, target, root);
  const files = join(root, "files");
  mkdirSync(join(files, "src"), { recursive: true });
  writeFileSync(join(files, "src/a.js"), "changed\n");

  const seen = await sandbox.test("cat src/a.js keep.js made-by-install; id -u", files);
  assert.deepEqual(seen, { ok: true, output: "changed\nkeep\ninstalled\n1000" });
  assert.equal((await sandbox.test("cat src/a.js", null)).output, "one\ntwo");
  assert.equal((await sandbox.test("exit 3 # comment", null)).ok, false);
  const online =
    "node -e \"fetch('https://example.com').then(()=>process.exit(0),()=>process.exit(1))\"";
  assert.equal((await sandbox.test(online, null)).ok, false);
});
