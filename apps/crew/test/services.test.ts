import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { GitHub } from "../src/integrations/github.ts";
import { SlackClient, SlackOutbox } from "../src/integrations/slack.ts";
import { SonarClient } from "../src/integrations/sonar.ts";
import { waitForGate } from "../src/night/gate.ts";
import { exec, stopLeftover } from "../src/platform/exec.ts";
import { fakeServer, tempDir } from "./helpers.ts";

const TIMES = { pollMs: 1, startMs: 30, limitMs: 100, mainStartMs: 10 };
const run = { id: 1, name: "test", app: { slug: "github-actions" } };

async function gate(
  t: Parameters<typeof tempDir>[0],
  checks: object[],
  analysed: { sha: string; status: string } | null,
  issues: object[] = [],
) {
  const baseUrl = await fakeServer(t, (url, _request, response) => {
    const { pathname } = url;
    let body: unknown = { issues };
    if (pathname.endsWith("/logs")) return void response.end("line one\nAssertionError: 1 != 2");
    if (pathname.includes("check-runs")) body = { check_runs: checks };
    if (pathname.includes("project_pull_requests")) {
      const status = { qualityGateStatus: analysed?.status };
      const found = { key: "1", commit: { sha: analysed?.sha }, status };
      body = { pullRequests: analysed ? [found] : [] };
    }
    if (pathname.includes("project_status")) body = { projectStatus: { conditions: [] } };
    response.end(JSON.stringify(body));
  });
  const github = new GitHub("t", "me/app", { baseUrl });
  const sonar = new SonarClient("t", { baseUrl });
  return waitForGate(github, sonar, "p", { number: 1, sha: "new" }, TIMES);
}

const done = { ...run, status: "completed", conclusion: "success" };

test("silence, an old commit or a missing check is never a pass", async (t) => {
  const none = await gate(t, [], null);
  assert.deepEqual([none.ok, none.retry, none.by], [false, false, "ci"]);
  const pending = await gate(t, [{ ...run, status: "in_progress", conclusion: null }], null);
  assert.deepEqual([pending.ok, pending.by], [false, "ci"]);
  const old = await gate(t, [done], { sha: "old", status: "OK" });
  assert.deepEqual([old.ok, old.retry, old.by], [false, false, "sonar"]);
  assert.match(old.problems[0] ?? "", /did not analyse this commit/);
  assert.equal((await gate(t, [done], { sha: "new", status: "OK" })).ok, true);
});

test("a green gate with a new issue is no pass, and SonarQube's own check is not CI", async (t) => {
  const issue = { key: "k", rule: "r:S1", component: "p:src/a.js", message: "New", impacts: [] };
  const report = await gate(t, [done], { sha: "new", status: "OK" }, [issue]);
  assert.equal(report.ok, false);
  assert.match(report.problems.join(), /src\/a\.js:1 r:S1 New/);
  const sonarOnly = await gate(t, [{ ...done, app: { slug: "sonarqubecloud" } }], null);
  assert.match(sonarOnly.problems[0] ?? "", /No CI check started/);
});

test("failed CI comes back with the end of its log", async (t) => {
  const report = await gate(t, [{ ...done, conclusion: "failure" }], null);
  assert.deepEqual([report.ok, report.retry], [false, true]);
  assert.match(report.problems.join("\n"), /CI failed: test\n.*\n.*\nAssertionError: 1 != 2/s);
});

test("waiting Slack messages are sent later, once and in order", async (t) => {
  let down = true;
  const posts: { text: string; blocks?: unknown[] }[] = [];
  const baseUrl = await fakeServer(t, async (url, request, response) => {
    let text = "";
    for await (const chunk of request) text += chunk;
    if (url.pathname === "/chat.postMessage" && !down) posts.push(JSON.parse(text));
    response.end(JSON.stringify({ ok: !down, error: "down" }));
  });
  const file = join(tempDir(t), "slack.json");
  const problems: string[] = [];
  const open = () => {
    const client = new SlackClient("token", "C1", baseUrl);
    return new SlackOutbox(
      file,
      client,
      (text) => text.replace("secret", "[removed]"),
      (problem) => problems.push(problem),
    );
  };
  const first = open();
  first.add({ text: "start secret", blocks: [{ type: "header", text: "a secret" }] });
  first.add({ text: "end", blocks: [] });
  await first.flush();
  assert.equal(first.waiting, 2);
  assert.deepEqual(problems, ["Slack said: down"]);
  assert.ok(!readFileSync(file, "utf8").includes("secret"));

  down = false;
  await open().flush();
  assert.deepEqual(
    posts.map((post) => [post.text, post.blocks]),
    [
      ["start [removed]", [{ type: "header", text: "a [removed]" }]],
      ["end", undefined],
    ],
  );
  await open().flush();
  assert.equal(posts.length, 2);
});

test("the report still arrives when the message it replies to was deleted", async (t) => {
  const threads: unknown[] = [];
  const baseUrl = await fakeServer(t, async (_url, request, response) => {
    let text = "";
    for await (const part of request) text += part;
    const { thread_ts } = JSON.parse(text);
    threads.push(thread_ts);
    const answer = thread_ts ? { ok: false, error: "thread_not_found" } : { ok: true, ts: "1.5" };
    response.end(JSON.stringify(answer));
  });
  const client = new SlackClient("token", "C1", baseUrl);
  const box = new SlackOutbox(join(tempDir(t), "slack.json"), client, (text) => text, assert.fail);
  box.add({ text: "start", blocks: [] });
  box.add({ text: "end", blocks: [] });
  await box.flush();
  assert.deepEqual(threads, [undefined, "1.5", undefined]);
  assert.equal(box.waiting, 0);
});

test("a program that outlived a crash is found by its session and stopped", async () => {
  const marker = randomBytes(8).toString("hex");
  const args = ["-e", "setInterval(() => {}, 1000)", marker];
  const child = spawn(process.execPath, args, { detached: true, stdio: "ignore" });
  const ended = once(child, "exit");
  assert.equal(await stopLeftover(exec, marker), 1);
  assert.deepEqual(await ended, [null, "SIGKILL"]);
});
