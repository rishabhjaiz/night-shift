import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { newestNight } from "../src/cli/run-folders.ts";
import { answerCommand, type BotDeps } from "../src/cli/slack-bot.ts";
import { EDITABLE_NAMES, editSetting, readSetting } from "../src/config/edit.ts";
import { parseConfig } from "../src/config/load.ts";
import type { Issue } from "../src/domain/issue.ts";
import type { Job } from "../src/domain/job.ts";
import { type NightNow, newNight, newRecord } from "../src/domain/night.ts";
import { SlackCommands } from "../src/integrations/slack-commands.ts";
import { createRedactor } from "../src/platform/redact.ts";
import { askToStop } from "../src/storage/stop-request.ts";
import { tempDir } from "./helpers.ts";

const SOURCE = readFileSync(new URL("../../../tonight.example.yml", import.meta.url), "utf8")
  .replace("OWNER/REPO", "me/app")
  .replace("PROJECT_KEY", "me_app")
  .replace(/channel: \S+/, "channel: C0AAAAAAAA");

test("a changed setting keeps the rest of the file and its comments", () => {
  const { source, before, after } = editSetting(SOURCE, "merge", "when_green");
  assert.deepEqual([before, after], ["never", "when_green"]);
  const comments = (text: string) => text.match(/#.*/g);
  assert.deepEqual(comments(source), comments(SOURCE));
  assert.deepEqual(parseConfig(source), { ...parseConfig(SOURCE), merge: "when_green" });
});

test("lists, numbers and full names work, and all means no filter", () => {
  const severity = editSetting(SOURCE, "issues.severity", "blocker, High").source;
  assert.deepEqual(parseConfig(severity).issues.severity, ["BLOCKER", "HIGH"]);
  assert.deepEqual(
    parseConfig(editSetting(severity, "severity", "all").source).issues.severity,
    [],
  );
  assert.equal(parseConfig(editSetting(SOURCE, "omega_usd", "2.5").source).budget.omegaUsd, 2.5);
});

test("the target, the channel and wrong values can't be set", () => {
  for (const name of ["repo", "target.test", "install", "lint", "image", "channel", "__proto__"]) {
    assert.throws(() => editSetting(SOURCE, name, "x"), /can't be changed here/);
  }
  assert.throws(() => editSetting(SOURCE, "merge", "always"), /must be one of never, when_green/);
  assert.throws(() => editSetting(SOURCE, "omega_usd", "lots"), /must be a number/);
  assert.throws(() => editSetting(SOURCE, "stop_after", "7h\ntarget: x"), /must look like/);
  assert.throws(() => editSetting(SOURCE, "merge", ""), /say the new value/);
});

const NOW: NightNow = {
  ...{ runDir: "runs/x", state: null, running: false, startedAt: 0 },
  ...{ stopping: false, last: null, failedStart: null },
};

function bot(t: TestContext, more: Partial<BotDeps> = {}) {
  const folder = tempDir(t);
  const path = join(folder, "tonight.yml");
  writeFileSync(path, SOURCE);
  const stopped: string[] = [];
  const deps: BotDeps = {
    ...{ file: "tonight.yml", folder, channel: "C0AAAAAAAA", night: () => null },
    redact: createRedactor({ MY_TOKEN: "very-secret" }, "/Users/someone"),
    prs: async () => [],
    work: async (_, prs) => ({ jobs: [], total: 3, read: 3, skipped: 0, inPr: prs && 3, alone: 0 }),
    stop: (runDir) => stopped.push(runDir),
    ...more,
  };
  const ask = (text: string, channel = deps.channel) =>
    answerCommand({ text, channel, user: "U0BBBB" }, deps);
  /** The whole answer as text. */
  const say = async (text: string, channel?: string) => JSON.stringify(await ask(text, channel));
  return { ask, say, stopped, read: () => readFileSync(path, "utf8"), path };
}

test("a setting is changed for all to see, and shown again", async (t) => {
  const { ask, say, read } = bot(t);
  const answer = await ask("set merge: when_green");
  assert.equal(answer.forAll, true);
  assert.match(answer.text, /<@U0BBBB> changed `merge` from `never` to `when_green`/);
  assert.match(answer.text, /will merge on its own/);
  assert.equal(parseConfig(read()).merge, "when_green");
  const shown = await ask("settings");
  assert.match(JSON.stringify(shown), /`merge` {2}when_green.*`stop_after` {2}7h.*me\/app/);
  assert.equal(shown.forAll, undefined);

  // The ways people type it.
  await say("SET Stop_After=2h");
  await say("set severity high, blocker");
  const { stopAfterMs, issues } = parseConfig(read());
  assert.deepEqual([stopAfterMs, issues.severity], [7_200_000, ["HIGH", "BLOCKER"]]);
});

test("a setting without a value is explained, and the same value changes nothing", async (t) => {
  const { ask, say, read } = bot(t);
  assert.match(await say("set stop_after"), /`stop_after` is `7h` now.*\/crew set stop_after 90m/);
  assert.match(await say("set"), /Settings for the next night/);
  const same = await ask("set merge never");
  assert.match(same.text, /already/);
  assert.equal(same.forAll, undefined);
  assert.equal(read(), SOURCE);
});

test("every example of a setting is a value that works", () => {
  const source = `${SOURCE}\nscreenshots:\n  every: 10m\n`;
  for (const name of EDITABLE_NAMES) {
    const { example } = readSetting(source, name);
    assert.doesNotThrow(() => editSetting(source, name, example), name);
  }
});

test("a wrong value or another channel changes nothing", async (t) => {
  const { say, read } = bot(t);
  assert.match(await say("set merge <!channel>"), /didn't work.*must be one of/);
  assert.match(await say("set merge when_green", "C0OTHER000"), /only listen.*<#C0AAAAAAAA>/);
  assert.match(await say("set test rm"), /can't be changed here/);
  assert.equal(read(), SOURCE);
});

test("an unknown command is named, and nothing in it can tag people", async (t) => {
  const { say } = bot(t);
  assert.match(await say(""), /What I can do/);
  assert.doesNotMatch(await say("help"), /don't know/);
  const answer = await say("dance `<!channel>`");
  assert.match(answer, /don't know `dance '&lt;!channel&gt;'`/);
  assert.match(answer, /\/crew prs/);
});

test("a file with a mistake or a secret in it is neither shown nor rewritten", async (t) => {
  const { say, read, path } = bot(t);
  const withSecret = `${SOURCE}# very-secret\n`;
  writeFileSync(path, withSecret);
  assert.doesNotMatch(await say("settings"), /very-secret/);
  assert.match(await say("set merge when_green"), /Change it by hand/);
  assert.equal(read(), withSecret);
  writeFileSync(path, SOURCE.replace("merge: never", "merge: maybe"));
  assert.match(await say("settings"), /tonight.yml has a mistake in it. merge: must be one of/);
});

test("the status fits what the night is doing", async (t) => {
  const start = { repo: "me/app", project: "p", local: false, startedAt: 0 };
  const stopAt = Date.now() + 25 * 60_000;
  const state = newNight({ ...start, stopAt, before: { open: 9, gate: "OK" } });
  const status = (night: Partial<NightNow> | null) =>
    bot(t, { night: () => night && { ...NOW, ...night } }).say("status");
  const running = { state, running: true };
  const issue = { key: "k", rule: "js:S1", path: "src/a.js" } as Issue;
  const job: Job = {
    id: "1",
    paths: ["src/a.js"],
    rule: "js:S1",
    severity: "HIGH",
    issues: [issue],
  };

  assert.match(await status(null), /no night yet.*npm start/);
  assert.match(await status({ running: true }), /Getting ready.*untouched code/);
  assert.match(await status({ running: true, stopping: true }), /ends before the first batch/);
  assert.match(await status({ failedStart: 5 }), /ended before its first batch/);

  const working = await status(running);
  assert.match(working, /crew is working.*choosing the next batch.*25 min left/);
  assert.match(working, /\*0\* fixed.*9 open at the start.*Gate passed/);
  const busy = { ...state, jobs: [newRecord(job, { step: "tirion" })] };
  assert.match(await status({ ...running, state: busy }), /a.js` {2}Tirion is changing the code/);
  assert.match(await status({ ...running, stopping: true }), /this is the last batch/);
  const late = { ...state, stopAt: 1 };
  assert.match(await status({ ...running, state: late }), /Time is up, this is the last batch/);
  const last = { type: "waiting", message: "Trying again in 60s", at: 0 };
  assert.match(await status({ ...running, last }), /didn't work at .*Trying again in 60s/);
  const ending = { ...state, stopReason: "the time is up" };
  assert.match(await status({ ...running, state: ending }), /writing the report/);

  assert.match(await status({ state }), /was cut off.*npm run resume/);
  const pr = { number: 4, url: "https://github.com/me/app/pull/4" };
  const ready = newRecord(job, { outcome: "ready", pr });
  const ended = await status({
    state: { ...ending, endedAt: 5, jobs: [ready] },
    failedStart: 6,
  });
  assert.match(ended, /ended before its first batch.*last night is done: 0 issues fixed/);
  assert.match(ended, /Ready to merge.*pull\/4\|#4.*Ended because the time is up/);
});

test("stop asks a running night once, for all to see", async (t) => {
  const stop = async (night: Partial<NightNow> | null) => {
    const { ask, stopped } = bot(t, { night: () => night && { ...NOW, ...night } });
    const { text, forAll } = await ask("stop");
    return { text, forAll, stopped };
  };
  const asked = await stop({ running: true });
  assert.match(asked.text, /<@U0BBBB> asked the crew to stop/);
  assert.deepEqual([asked.forAll, asked.stopped], [true, ["runs/x"]]);
  for (const night of [null, {}, { running: true, stopping: true }]) {
    const { forAll, stopped } = await stop(night);
    assert.deepEqual([forAll, stopped], [false, []]);
  }
  assert.match(await bot(t).say("start"), /can't start a night from Slack.*npm start/);
});

test("the pull requests are listed, and issues say when GitHub is down", async (t) => {
  const pr = { number: 7, url: "https://github.com/me/app/pull/7", branch: "b", body: "" };
  const many = Array.from({ length: 20 }, () => ({ ...pr, title: "fix <!here>" }));
  const listed = await bot(t, { prs: async () => many }).say("prs");
  assert.match(listed, /20 pull requests open.*pull\/7\|#7> {2}fix &lt;!here&gt;.*and 5 more/);
  assert.match(await bot(t).say("prs"), /No pull request of the crew is open/);
  assert.match(await bot(t).say("issues"), /Nothing for the next night.*3 already in a pull/);

  const job: Job = {
    ...{ id: "1", paths: ["a.js"], rule: "js:S1", severity: "HIGH" },
    issues: [{ key: "k" } as Issue],
  };
  const start = { repo: "me/app", project: "p", local: false, startedAt: 0, stopAt: 1 };
  const last = newNight({ ...start, before: { open: 1, gate: null } });
  // One that was tried is worth another try. One that was left alone is not.
  const tried = newRecord({ ...job, issues: [{ key: "t" } as Issue] }, { tries: 1 });
  last.jobs = [newRecord(job, { outcome: "left-alone" }), { ...tried, outcome: "needs-you" }];
  const seen: string[][] = [];
  const later = bot(t, {
    night: () => ({ ...NOW, state: last }),
    work: async (_, __, known) => {
      seen.push([...known]);
      return { jobs: [], total: 1, read: 1, skipped: 0, inPr: 0, alone: known.size };
    },
  });
  assert.match(await later.say("issues"), /1 left alone last time/);
  assert.deepEqual(seen, [["k"]]);

  const down = bot(t, { prs: () => Promise.reject(new Error("GitHub answered 502")) });
  assert.match(await down.say("issues"), /GitHub didn't answer/);
  assert.match(await down.say("prs"), /didn't work. GitHub answered 502/);
});

test("only our own mistakes come with the hint to restart the bot", async (t) => {
  const broken = (error: Error) =>
    bot(t, {
      night: () => {
        throw error;
      },
    }).say("status");
  assert.match(await broken(new TypeError("undefined")), /restart this bot/);
  assert.doesNotMatch(await broken(new TypeError("fetch failed", { cause: "x" })), /restart/);
});

test("the newest night is found while it gets ready, runs, or after it failed to start", (t) => {
  const root = tempDir(t);
  const make = (hour: number, files: Record<string, string>) => {
    const dir = join(root, `2026-01-02T${hour}-00-00-000Z`);
    mkdirSync(dir);
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    return dir;
  };
  assert.equal(newestNight(root), null);
  const start = { repo: "me/app", project: "p", local: false, startedAt: 0, stopAt: 1 };
  const state = { ...newNight({ ...start, before: { open: 9, gate: "OK" } }), endedAt: 5 };
  const old = make(10, { "state.json": JSON.stringify(state) });
  make(11, {});
  const failed = newestNight(root);
  assert.equal(failed?.runDir, old);
  assert.equal(failed?.failedStart, Date.parse("2026-01-02T11:00:00Z"));

  // Our parent is a process that surely runs.
  const ready = make(12, { "crew.pid": String(process.ppid) });
  const now = newestNight(root);
  assert.deepEqual([now?.runDir, now?.running, now?.state], [ready, true, null]);
  assert.equal(now?.stopping, false);
  askToStop(ready);
  assert.equal(newestNight(root)?.stopping, true);
});

/** Slack's side of Socket Mode: just enough of a WebSocket server for short messages. */
async function fakeSlack(t: TestContext) {
  const sockets: Socket[] = [];
  const got = { acks: [] as string[], answers: [] as unknown[], tokens: [] as unknown[] };
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    if (request.url === "/apps.connections.open") {
      got.tokens.push(request.headers.authorization);
      response.end(JSON.stringify({ ok: true, url: `${socketUrl}?ticket=a%26b&app_id=1` }));
    } else {
      got.answers.push(JSON.parse(body));
      response.end("ok");
      server.emit("answered");
    }
  });
  const send = (socket: Socket | undefined, value: object) => {
    const data = Buffer.from(JSON.stringify(value));
    const { length } = data;
    const size = Buffer.from(
      length < 126 ? [0x81, length] : [0x81, 126, length >> 8, length & 255],
    );
    socket?.write(Buffer.concat([size, data]));
  };
  server.on("upgrade", (request, socket: Socket) => {
    assert.equal(request.url, "/?ticket=a%26b&app_id=1");
    const key = `${request.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`;
    const accept = createHash("sha1").update(key).digest("base64");
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    socket.on("error", () => {});
    socket.on("data", (bytes) => {
      // Several messages can arrive at once. All of them are short.
      for (let at = 0; at < bytes.length; ) {
        const end = at + 6 + ((bytes[at + 1] ?? 0) & 127);
        const mask = bytes.subarray(at + 2, at + 6);
        const text = bytes.subarray(at + 6, end).map((byte, i) => byte ^ (mask[i % 4] ?? 0));
        if (bytes[at] === 0x81) got.acks.push(JSON.parse(text.toString()).envelope_id);
        if (bytes[at] === 0x88) socket.end(Buffer.from([0x88, 0]));
        at = end;
      }
    });
    sockets.push(socket);
    send(socket, { type: "hello" });
    server.emit("connected");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const socketUrl = `${base.replace("http", "ws")}/`;
  t.after(() => {
    for (const socket of sockets) socket.destroy();
    server.close();
  });
  const command = async (id: string, responseUrl = `${base}/answer`) => {
    const answered = once(server, "answered");
    const payload = { text: "status", channel_id: "C1", user_id: "U1", response_url: responseUrl };
    send(sockets.at(-1), { type: "slash_commands", envelope_id: id, payload });
    return answered;
  };
  return { base, socketUrl, sockets, got, send, command, server };
}

test("commands are confirmed and answered, also over a new connection", {
  timeout: 20_000,
}, async (t) => {
  const slack = await fakeSlack(t);
  const problems: string[] = [];
  const ready = Promise.withResolvers<void>();
  const commands = new SlackCommands({
    appToken: "xapp",
    baseUrl: slack.base,
    answerUrl: slack.base,
    socketUrls: [slack.socketUrl],
    answer: async ({ text, channel, user }) => ({ text: `${text} ${channel} ${user}` }),
    onProblem: (message) => problems.push(message),
    onReady: ready.resolve,
  });
  const listening = commands.listen();
  await ready.promise;
  await slack.command("one");

  // Slack renews connections from time to time.
  let connected = once(slack.server, "connected");
  slack.send(slack.sockets[0], { type: "disconnect", reason: "refresh_requested" });
  await connected;
  await slack.command("two");

  // The connection breaks.
  connected = once(slack.server, "connected");
  slack.sockets[1]?.destroy();
  await connected;
  await slack.command("three");

  assert.deepEqual(slack.got.acks, ["one", "two", "three"]);
  const answer = { response_type: "ephemeral", text: "status C1 U1" };
  assert.deepEqual(slack.got.answers, [answer, answer, answer]);
  assert.deepEqual(slack.got.tokens, ["Bearer xapp", "Bearer xapp", "Bearer xapp"]);
  assert.deepEqual(problems, []);
  commands.stop();
  await listening;
});

test("answers only go to Slack, and a wrong token ends the bot", { timeout: 20_000 }, async (t) => {
  const slack = await fakeSlack(t);
  const problem = Promise.withResolvers<string>();
  const ready = Promise.withResolvers<void>();
  const options = {
    ...{ appToken: "xapp", baseUrl: slack.base, onReady: ready.resolve },
    answer: async () => ({ text: "x" }),
    onProblem: problem.resolve,
    socketUrls: [slack.socketUrl],
  };
  const commands = new SlackCommands(options);
  const listening = commands.listen();
  await ready.promise;
  void slack.command("one", `${slack.base}/elsewhere`);
  assert.match(await problem.promise, /not Slack's/);
  assert.deepEqual(slack.got.answers, []);
  commands.stop();
  await listening;

  const { socketUrls: _, ...real } = options;
  await assert.rejects(new SlackCommands(real).listen(), /connection is not Slack's/);
  const lookalike = {
    ...real,
    socketUrls: [slack.socketUrl.replace("127.0.0.1", "127.0.0.1.evil")],
  };
  await assert.rejects(new SlackCommands(lookalike).listen(), /connection is not Slack's/);
  assert.equal(slack.sockets.length, 1);

  const refused = createServer((_, response) =>
    response.end('{"ok":false,"error":"invalid_auth"}'),
  );
  refused.listen(0, "127.0.0.1");
  await once(refused, "listening");
  t.after(() => refused.close());
  const baseUrl = `http://127.0.0.1:${(refused.address() as AddressInfo).port}`;
  await assert.rejects(new SlackCommands({ ...options, baseUrl }).listen(), /invalid_auth/);
});
