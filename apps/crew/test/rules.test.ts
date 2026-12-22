import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChangedFile } from "../src/domain/change.ts";
import { changeProblems, isProtected, isTest } from "../src/domain/change-rules.ts";

function file(path: string, change: Partial<ChangedFile> = {}): ChangedFile {
  const base = { status: "M", oldMode: "100644", newMode: "100644", added: 1, removed: 1 };
  return { ...base, path, ...change };
}
const problems = (files: ChangedFile[], diff = "", job = "src/a.js") =>
  changeProblems({ files, diff }, job).join(" | ");

test("a small change in the job's file is fine", () => {
  assert.equal(problems([file("src/a.js"), file("src/new.js", { status: "A" })]), "");
});

test("each limit gives its reason", () => {
  assert.match(problems([]), /Nothing was changed/);
  assert.match(problems([file("src/b.js")]), /src\/a\.js was not changed/);
  assert.match(
    problems(["a", "b", "c", "d"].map((n) => file(`src/${n}.js`))),
    /4 files.*limit is 3/,
  );
  assert.match(problems([file("src/a.js", { added: 60, removed: 41 })]), /101 lines.*limit is 100/);
  assert.equal(problems([file("src/a.js", { added: 60, removed: 40 })]), "");
  assert.match(problems([file("src/a.js", { status: "D", newMode: "000000" })]), /was deleted/);
  assert.match(problems([file("src/a.js", { newMode: "120000" })]), /not a normal file/);
  assert.match(problems([file("src/a.js", { newMode: "100755" })]), /permissions/);
  assert.match(problems([file("src/a.js", { added: null, removed: null })]), /binary/);
  assert.match(problems([file("src/a.js"), file("package.json")]), /package\.json may not be/);
  assert.match(problems([file("src/a.js"), file("test/a.js")]), /may not change tests/);
  assert.equal(problems([file("test/a.js")], "", "test/a.js"), "");
});

test("a new switch-off comment is refused, moving an old one is not", () => {
  const files = [file("src/a.js")];
  assert.match(problems(files, "+++ b/a\n+x(); // NOSONAR"), /switches a rule off/);
  assert.match(problems(files, "+/* ESLint-Disable */"), /switches a rule off/);
  assert.equal(problems(files, "-x(); // NOSONAR\n+  x(); // NOSONAR"), "");
});

test("protected files and tests are recognised", () => {
  const locked = [
    "a/package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    ".github/workflows/ci.yml",
    ".gitattributes",
    ".npmrc",
    ".eslintrc.json",
    "eslint.config.mjs",
    "tsconfig.build.json",
    "sonar-project.properties",
    "biome.json",
  ];
  for (const path of locked) assert.ok(isProtected(path), path);
  for (const path of ["src/package.js", "src/github/x.js"]) assert.ok(!isProtected(path), path);
  for (const path of ["test/a.js", "src/__tests__/a.ts", "src/a.test.ts"]) assert.ok(isTest(path));
  for (const path of ["src/latest/a.js", "src/contest.js"]) assert.ok(!isTest(path), path);
});
