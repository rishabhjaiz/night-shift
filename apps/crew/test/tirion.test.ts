import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkTools,
  createTirion,
  readDecision,
  TirionUnavailable,
  tirionEnv,
} from "../src/integrations/tirion.ts";
import { fence, readSteps, stepsToMarkdown } from "../src/integrations/tirion-reasoning.ts";
import type { Exec, Ran } from "../src/platform/exec.ts";
import { createRedactor } from "../src/platform/redact.ts";
import { tempDir } from "./helpers.ts";

const DECISION = { changed: "a", why: "b", considered: "c", unsure: "nothing" };
const good = {
  outcome: { status: "completed" },
  model_steps: 3,
  final_text: `Done:\n\`\`\`json\n${JSON.stringify(DECISION)}\n\`\`\``,
  usage: { turn: { input_tokens: 10, output_tokens: 2, estimated_usd_micros: 155_662 } },
};
const ran = (code: number, value: unknown, timedOut = false): Ran => ({
  code,
  stdout: JSON.stringify(value),
  stderr: "",
  timedOut,
});

/** Plays Tirion: hands out the answers in order, and writes a session for an export. */
function fakeExec(answers: Ran[], calls: string[][] = []): Exec {
  return async (_command, args) => {
    calls.push(args);
    if (args[0] !== "sessions") return answers.shift() ?? ran(1, {});
    const file = args.at(-1) ?? "";
    writeFileSync(file, '{"events":[]}');
    mkdirSync(`${file}.atif`);
    return ran(0, {});
  };
}

test("a good run gives the decision, the usage and the session, and leaves no raw export", async (t) => {
  const dir = tempDir(t);
  const ids: string[] = [];
  const calls: string[][] = [];
  const tirion = createTirion(fakeExec([ran(0, good)], calls), []);
  const task = { taskFile: "/t.md", copy: dir, dir, beforeStart: (id: string) => ids.push(id) };
  const result = await tirion(task);
  assert.deepEqual(result.decision, DECISION);
  assert.deepEqual(result.usage, { inputTokens: 10, outputTokens: 2, estimatedUsd: 0.155662 });
  assert.equal(result.session, '{"events":[]}');
  assert.match(ids[0] ?? "", /^[0-9a-f]{16}$/);
  assert.equal(calls[0]?.at(-1), ids[0]);
  assert.equal(calls[1]?.[2], ids[0]);
  assert.ok(!existsSync(join(dir, "session.tmp.json")));
  assert.ok(!existsSync(join(dir, "session.tmp.json.atif")));
});

test("a lost connection is tried again with a new session, then given up", async (t) => {
  const dir = tempDir(t);
  const ids: string[] = [];
  const task = { taskFile: "/t.md", copy: dir, dir, beforeStart: (id: string) => ids.push(id) };
  const planUsedUp = ran(1, { outcome: { status: "failed" }, error: "limit", model_steps: 0 });
  const answers = [ran(75, { model_steps: 2 }), planUsedUp, ran(0, good)];
  assert.ok((await createTirion(fakeExec(answers), [1, 1])(task)).ok);
  assert.equal(new Set(ids).size, 3);
  await assert.rejects(createTirion(fakeExec([planUsedUp]), [])(task), TirionUnavailable);
});

test("a failure or timeout during the work is a failed try, and unknown usage stays unknown", async (t) => {
  const dir = tempDir(t);
  const task = { taskFile: "/t.md", copy: dir, dir, beforeStart: () => {} };
  const failed = ran(1, { outcome: { status: "failed" }, error: "asked", model_steps: 4 });
  const first = await createTirion(fakeExec([failed]), [])(task);
  assert.deepEqual([first.ok, first.problem, first.usage], [false, "asked", null]);
  const asked = ran(1, { error: "non-interactive prompt requested permission; x", model_steps: 4 });
  assert.match((await createTirion(fakeExec([asked]), [])(task)).problem, /needed an approval/);
  const second = await createTirion(fakeExec([ran(1, {}, true)]), [])(task);
  assert.match(second.problem, /Stopped after 15 minutes/);
});

test("a missing or incomplete decision is null", () => {
  for (const text of [
    "",
    "all done",
    '{"changed":"a"}',
    '{"changed":1,"why":"","considered":""}',
  ]) {
    assert.equal(readDecision(text), null);
  }
});

test("a missing or silent program is named before the night starts", async () => {
  const answer =
    (broken: string, code: number | null): Exec =>
    async (command) => {
      if (command === broken && code === null) throw new Error("ENOENT");
      return ran(command === broken ? (code ?? 0) : 0, {});
    };
  await checkTools(answer("", 0));
  await assert.rejects(checkTools(answer("tirion", null)), /tirion is not installed/);
  await assert.rejects(checkTools(answer("docker", 1)), /docker doesn't answer/);
});

test("Tirion gets no keys and no GitHub login", () => {
  const env = tirionEnv({
    HOME: "/h",
    ANTHROPIC_API_KEY: "k",
    SONAR_TOKEN: "s",
    GITHUB_TOKEN: "g",
  });
  assert.equal(env.HOME, "/h");
  assert.match(env.PATH ?? "", /\/h\/\.local\/bin$/);
  assert.equal(env.GH_CONFIG_DIR, "/dev/null");
  assert.doesNotMatch(Object.keys(env).join(), /ANTHROPIC|SONAR|GITHUB/);
});

test("only thinking, actions and results are kept from a session, without secrets", () => {
  const session = JSON.stringify({
    metadata: { system: "private prompt" },
    events: [
      { ts_unix_ms: 0, kind: "user_memory_ingested", payload: { text: "private memory" } },
      {
        ts_unix_ms: 0,
        kind: "reasoning",
        payload: { payload: { blocks: [{ kind: "thinking", text: "in /Users/me/x" }] } },
      },
      {
        ts_unix_ms: 1000,
        kind: "tool_call",
        payload: { tool: "shell", arguments: { command: "cat a.js" } },
      },
      {
        ts_unix_ms: 2000,
        kind: "tool_result",
        payload: { output: { output: "x".repeat(5000) }, tool_result: { tool_name: "shell" } },
      },
    ],
  });
  const steps = readSteps(session, createRedactor({}, "/Users/me"));
  assert.deepEqual(
    steps.map((step) => step.kind),
    ["thinking", "action", "result"],
  );
  assert.equal(steps[0]?.text, "in ~/x");
  assert.ok((steps[2]?.text.length ?? 0) < 1600);
  const page = stepsToMarkdown("T", steps);
  assert.match(page, /## 00:00:01 Action \(shell\)\n\n```\ncat a\.js\n```/);
  assert.doesNotMatch(page, /private/);
  assert.equal(fence("a\n```\nb"), "````\na\n```\nb\n````");
});
