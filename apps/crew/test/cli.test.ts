import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { readArgs } from "../src/cli/args.ts";
import { tempDir } from "./helpers.ts";

test("a night uses Slack unless it is told not to, and does one thing at a time", () => {
  assert.deepEqual(readArgs([]), { mode: "night", config: "tonight.yml", useSlack: true });
  assert.deepEqual(readArgs(["--resume", "--no-slack"]), {
    mode: "resume",
    config: "tonight.yml",
    useSlack: false,
  });
  assert.throws(() => readArgs(["--resume", "--one"]), /Usage:/);
  assert.throws(() => readArgs(["--no-slak"]), /Usage:/);
});

test("a helper ends with the crew, even when the crew is killed", {
  timeout: 20_000,
}, async (t) => {
  const dir = tempDir(t);
  const module = JSON.stringify(join(import.meta.dirname, "../src/cli/helper.ts"));
  const helper = join(dir, "helper.ts");
  const crew = join(dir, "crew.ts");
  writeFileSync(
    helper,
    `import { followParent } from ${module};
    const file = await followParent();
    setInterval(() => {}, 1000);
    console.log(JSON.stringify([process.pid, file]));`,
  );
  writeFileSync(
    crew,
    `import { startHelper } from ${module};
    startHelper([${JSON.stringify(helper)}], "my night.yml", console.error);
    setInterval(() => {}, 1000);`,
  );
  const parent = spawn(process.execPath, [crew], { stdio: ["ignore", "pipe", "inherit"] });
  const [line] = (await once(parent.stdout, "data")) as [Buffer];
  const [pid, file] = JSON.parse(String(line)) as [number, string];
  assert.equal(file, "my night.yml");
  assert.ok(process.kill(pid, 0));
  // The helper has the same output, so this closes only when both are gone.
  const closed = once(parent.stdout, "close");
  parent.kill("SIGKILL");
  await closed;
  // Linux still lists a dead program for a moment.
  const listed = () => {
    try {
      return process.kill(pid, 0);
    } catch {
      return false;
    }
  };
  while (listed()) await setTimeout(20);
});
