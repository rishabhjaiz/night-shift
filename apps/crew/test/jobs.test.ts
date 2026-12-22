import assert from "node:assert/strict";
import { test } from "node:test";
import { previewText } from "../src/cli/preview.ts";
import type { Issue } from "../src/domain/issue.ts";
import { makeJobs, skipPaths } from "../src/domain/job.ts";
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
    jobs.map((job) => [job.severity, job.path, job.rule]),
    [
      ["HIGH", "src/b.js", "javascript:S1"],
      ["MEDIUM", "src/a.js", "javascript:S1"],
      ["LOW", "src/b.js", "javascript:S2"],
    ],
  );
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
