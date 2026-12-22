import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ConfigError } from "../src/config/config.ts";
import { loadConfig, parseConfig } from "../src/config/load.ts";
import { configText } from "../src/config/print.ts";
import { tempDir } from "./helpers.ts";

const example = readFileSync(new URL("../../../tonight.example.yml", import.meta.url), "utf8");
const good = example.replace("OWNER/REPO", "me/app").replace("PROJECT_KEY", "me_app");

function fails(source: string, message: RegExp): void {
  assert.throws(
    () => parseConfig(source),
    (error) => error instanceof ConfigError && message.test(error.message),
  );
}

test("the example file works once the repo is filled in", () => {
  const config = parseConfig(good);
  assert.equal(config.target.repo, "me/app");
  assert.equal(config.stopAfterMs, 7 * 3_600_000);
  assert.deepEqual(config.issues.rules, []);
  assert.equal(config.slack, undefined);
});

test("without a merge line the crew never merges", () => {
  assert.equal(parseConfig(good.replace(/^merge:.*$/m, "")).merge, "never");
  assert.equal(parseConfig(good.replace(/^merge:.*$/m, "merge: when_green")).merge, "when_green");
});

test("slack is read when it is there", () => {
  const config = parseConfig(`${good}\nslack:\n  channel: C0ABCDEF12\n`);
  assert.deepEqual(config.slack, { channel: "C0ABCDEF12", updates: "every_job" });
});

test("screenshots are read when they are there", () => {
  const config = parseConfig(`${good}\nscreenshots:\n  every: 30m\n  to_slack: yes\n`);
  assert.deepEqual(config.screenshots, { everyMs: 1_800_000, toSlack: true });
  fails(`${good}\nscreenshots:\n  every: often\n`, /screenshots\.every: must look like/);
});

test("the settings file must be inside the folder", (t) => {
  const root = tempDir(t);
  const folder = join(root, "crew");
  mkdirSync(join(folder, "nights"), { recursive: true });
  mkdirSync(join(root, "crew-other"));
  const inside = ["tonight.yml", "nights/a.yml", "..b.yml"];
  const outside = ["../out.yml", "../crew-other/a.yml"];
  for (const file of [...inside, ...outside]) writeFileSync(join(folder, file), good);
  for (const file of [...inside, join(folder, "tonight.yml")]) {
    assert.equal(loadConfig(file, folder).target.repo, "me/app");
  }
  for (const file of [...outside, join(root, "out.yml"), "."]) {
    assert.throws(() => loadConfig(file, folder), /--config: must be a file inside/);
  }
  assert.throws(() => loadConfig("missing.yml", folder), /Can't read missing\.yml/);
});

test("settings can be written as a tonight.yml again", () => {
  const more = "\nslack:\n  channel: C0ABCDEF12\nscreenshots:\n  every: 90m\n  to_slack: yes\n";
  for (const source of [good, good + more]) {
    const config = parseConfig(source);
    assert.deepEqual(parseConfig(configText(config)), config);
  }
});

test("a mistake names the setting", () => {
  fails(example, /target\.repo: replace the example value/);
  fails(good.replace("me/app", "https://github.com/me/app"), /target\.repo: must look like/);
  fails(good.replace("[SECURITY, RELIABILITY]", "[SECURE]"), /issues\.software_quality: "SECURE"/);
  fails(good.replace("[BLOCKER, HIGH, MEDIUM]", "HIGH"), /issues\.severity: must be a list/);
  fails(good.replace("rules: []", 'rules: ["a,b"]'), /issues\.rules: .*comma/);
  fails(good.replace("max_repair_tries: 2", "max_repair_tries: 1.5"), /max_repair_tries: must be/);
  fails(good.replace("stop_after: 7h", "stop_after: soon"), /stop_after: must look like/);
  fails(good.replace("omega_usd: 5", "omega_usd: 0"), /budget\.omega_usd: must be/);
  fails(good.replace("merge: never", "merge: always"), /merge: must be one of/);
  fails(good.replace("  test: npm test\n", ""), /target\.test: is missing/);
  fails(`${good}\nmrege: never\n`, /mrege: is not a known setting/);
  fails(good.replace("  tags: []", "  tag: []"), /issues\.tag: is not a known setting/);
  fails("", /empty/);
  fails("a: [", /Not valid YAML/);
});
