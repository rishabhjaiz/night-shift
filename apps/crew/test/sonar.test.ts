import assert from "node:assert/strict";
import { test } from "node:test";
import { issueFilters, SonarClient } from "../src/integrations/sonar.ts";
import { fakeServer, testConfig } from "./helpers.ts";

const TOKEN = "secret-token-value";
const raw = (n: number) => ({
  key: `k${n}`,
  rule: "javascript:S1",
  component: "me_app:src/a.js",
  line: n,
  message: "m",
  impacts: [{ severity: "LOW" }, { severity: "HIGH" }],
});

test("the filters go to SonarQube with its own names, and empty ones are left out", () => {
  assert.deepEqual(issueFilters(testConfig()), {
    componentKeys: "me_app",
    issueStatuses: "OPEN",
    s: "FILE_LINE",
    impactSoftwareQualities: "SECURITY,RELIABILITY",
    impactSeverities: "BLOCKER,HIGH,MEDIUM",
  });
});

test("all pages are read and the worst severity is kept", async (t) => {
  const all = Array.from({ length: 1203 }, (_, i) => raw(i));
  const baseUrl = await fakeServer(t, (url, request, response) => {
    assert.equal(request.headers.authorization, `Bearer ${TOKEN}`);
    const start = (Number(url.searchParams.get("p")) - 1) * 500;
    response.end(JSON.stringify({ total: all.length, issues: all.slice(start, start + 500) }));
  });
  const list = await new SonarClient(TOKEN, { baseUrl }).openIssues(testConfig());
  assert.equal(list.issues.length, 1203);
  assert.deepEqual(list.issues[7], {
    key: "k7",
    rule: "javascript:S1",
    path: "src/a.js",
    line: 7,
    message: "m",
    severity: "HIGH",
  });
});

test("SonarQube's 10,000 limit is respected and visible", async (t) => {
  let highestPage = 0;
  const baseUrl = await fakeServer(t, (url, _request, response) => {
    const page = Number(url.searchParams.get("p"));
    highestPage = Math.max(highestPage, page);
    const issues = Array.from({ length: 500 }, (_, i) => raw(page * 1000 + i));
    response.end(JSON.stringify({ total: 12_000, issues }));
  });
  const list = await new SonarClient(TOKEN, { baseUrl }).openIssues(testConfig());
  assert.equal(highestPage, 20);
  assert.equal(list.issues.length, 10_000);
  assert.equal(list.total, 12_000);
});

test("a total that is no whole number is refused and not repeated", async (t) => {
  const totals = ["1\nJobs 0", undefined, 1.5];
  const baseUrl = await fakeServer(t, (_url, _request, response) => {
    response.end(JSON.stringify({ total: totals.shift(), issues: [] }));
  });
  const sonar = new SonarClient(TOKEN, { baseUrl });
  for (const _ of [...totals]) {
    await assert.rejects(sonar.openIssues(testConfig()), {
      message: "SonarQube gave an unreadable number of issues",
    });
  }
  assert.equal(totals.length, 0);
});

test("a refused token fails at once with a clear message and without the token", async (t) => {
  let calls = 0;
  const baseUrl = await fakeServer(t, (_url, _request, response) => {
    calls++;
    response.writeHead(401).end();
  });
  await assert.rejects(new SonarClient(TOKEN, { baseUrl }).openIssues(testConfig()), (error) => {
    assert.match(String(error), /Check SONAR_TOKEN/);
    assert.doesNotMatch(String(error), new RegExp(TOKEN));
    return true;
  });
  assert.equal(calls, 1);
});

test("429 and 5xx are tried again, at most 3 times", async (t) => {
  const answers = [429, 503, 200, 500, 500, 500];
  const baseUrl = await fakeServer(t, (_url, _request, response) => {
    response.writeHead(answers.shift() ?? 500).end(JSON.stringify({ total: 0, issues: [] }));
  });
  const sonar = new SonarClient(TOKEN, { baseUrl, retryMs: 1 });
  assert.deepEqual(await sonar.openIssues(testConfig()), { issues: [], total: 0 });
  await assert.rejects(sonar.openIssues(testConfig()), /answered 500 .*after 3 tries/);
  assert.equal(answers.length, 0);
});

test("new lines and the limit for copies are read, and an unreadable number is no zero", async (t) => {
  let measures: object[] = [];
  let conditions: object[] = [];
  const asked: (string | null)[] = [];
  const baseUrl = await fakeServer(t, (url, _request, response) => {
    asked.push(url.searchParams.get("pullRequest"));
    const measured = url.pathname === "/api/measures/component";
    const answer = measured ? { component: { measures } } : { projectStatus: { conditions } };
    response.end(JSON.stringify(answer));
  });
  const sonar = new SonarClient(TOKEN, { baseUrl });
  assert.deepEqual(await sonar.newLines("me_app"), { lines: 0, copied: 0 });
  assert.equal(await sonar.copyLimit("me_app", 7), null);

  const measure = (metric: string, value: string) => ({ metric, periods: [{ index: 1, value }] });
  measures = [measure("new_duplicated_lines", "8"), measure("new_lines", "98")];
  conditions = [{ status: "OK", metricKey: "new_duplicated_lines_density", errorThreshold: "3" }];
  assert.deepEqual(await sonar.newLines("me_app", 7), { lines: 98, copied: 8 });
  assert.equal(await sonar.copyLimit("me_app", 7), 3);
  assert.deepEqual(asked, [null, "7", "7", "7"]);

  measures = [measure("new_lines", "many")];
  await assert.rejects(sonar.newLines("me_app"), /unreadable number/);
});
