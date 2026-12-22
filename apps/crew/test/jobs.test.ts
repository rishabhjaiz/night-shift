import assert from "node:assert/strict";
import { test } from "node:test";
import { previewText } from "../src/cli/preview.ts";
import type { Issue } from "../src/domain/issue.ts";
import { makeJobs, placeOf, skipPaths } from "../src/domain/job.ts";
import { testConfig } from "./helpers.ts";

function issue(key: string, change: Partial<Issue> = {}): Issue {
  const base = { rule: "javascript:S1", path: "src/a.js", line: 1, message: "", severity: "LOW" };
  return { ...base, key, ...change } as Issue;
}

test("23 issues in one file become jobs of 10, 10 and 3", () => {
  const issues = Array.from({ length: 23 }, (_, i) => issue(`k${i}`, { line: 23 - i }));
  const jobs = makeJobs(issues);
  assert.deepEqual(
    jobs.map((job) => job.issues.length),
    [10, 10, 3],
  );
  assert.deepEqual(
    jobs.map((job) => job.issues[0]?.line),
    [1, 11, 21],
  );
  assert.equal(new Set(jobs.map((job) => job.id)).size, 3);
});

test("ids and order don't depend on the order SonarQube answers in", () => {
  const issues = [
    issue("a", { path: "src/b.js", severity: "HIGH" }),
    issue("b", { path: "src/a.js" }),
    issue("c", { path: "src/b.js", rule: "javascript:S2" }),
    issue("d", { path: "src/a.js", line: 9, severity: "MEDIUM" }),
  ];
  const jobs = makeJobs(issues);
  assert.deepEqual(makeJobs(issues.toReversed()), jobs);
  assert.deepEqual(
    jobs.map((job) => [job.severity, job.paths, job.rule]),
    [
      ["HIGH", ["src/a.js", "src/b.js"], "javascript:S1"],
      ["LOW", ["src/b.js"], "javascript:S2"],
    ],
  );
});

const sizes = (issues: Issue[]) =>
  makeJobs(issues).map((job) => [job.paths.length, job.issues.length]);
const files = (amount: number, each: number, change: Partial<Issue> = {}) =>
  Array.from({ length: amount * each }, (_, i) =>
    issue(`${change.rule ?? ""}k${i}`, { path: `src/${i % amount}.js`, line: i, ...change }),
  );

test("a job has one rule in at most 5 files and at most 10 issues", () => {
  assert.deepEqual(sizes(files(7, 1)), [
    [5, 5],
    [2, 2],
  ]);
  assert.deepEqual(sizes(files(5, 4)), [
    [2, 8],
    [2, 8],
    [1, 4],
  ]);
  const two = [...files(2, 1), ...files(2, 1, { rule: "javascript:S2" })];
  assert.deepEqual(
    makeJobs(two).map((job) => job.rule),
    ["javascript:S1", "javascript:S2"],
  );
});

test("risky rules come last, one file at a time, however bad they are", () => {
  const risky = files(3, 1, { rule: "typescript:S2871", severity: "BLOCKER" });
  assert.deepEqual(sizes([...risky, ...files(2, 1)]), [
    [2, 2],
    [1, 1],
    [1, 1],
    [1, 1],
  ]);
});

test("files that can't be changed, or have to be alone, don't keep the others back", () => {
  const issues = [...files(3, 1), issue("p", { path: "package.json" })];
  assert.deepEqual(
    makeJobs(issues, ({ path }) => path === "src/1.js").map((job) => job.paths),
    [["src/0.js", "src/2.js"], ["package.json"], ["src/1.js"]],
  );
});

test("the files of a job are named in a few words", () => {
  assert.equal(placeOf(["a.js"]), "a.js");
  assert.equal(placeOf(["a.js", "b.js"]), "a.js and 1 more file");
  assert.equal(placeOf(["a.js", "b.js", "c.js"]), "a.js and 2 more files");
});

test("skip_paths leaves issues out and counts them", () => {
  const issues = [issue("a", { path: "test/fixtures/x/y.js" }), issue("b", { path: "test/z.js" })];
  const { kept, skipped } = skipPaths(issues, ["test/fixtures/**"]);
  assert.deepEqual(
    kept.map((item) => item.key),
    ["b"],
  );
  assert.equal(skipped, 1);
});

test("the preview shows the totals and warns when the list was cut", () => {
  const jobs = makeJobs([issue("a")]);
  const text = previewText(testConfig(), { jobs, total: 12_000, read: 10_000, skipped: 4 });
  assert.match(text, /Open issues {5}12000/);
  assert.match(text, /Skipped by path 4/);
  assert.match(text, /only 10000 of 12000/);
  assert.match(text, /LOW\s+javascript:S1\s+1\s+src\/a\.js\s+s1-/);
});
