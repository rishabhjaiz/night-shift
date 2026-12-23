import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { answerCommand, type BotDeps } from "../src/cli/slack-bot.ts";
import { editSetting } from "../src/config/edit.ts";
import { parseConfig } from "../src/config/load.ts";
import { newNight } from "../src/domain/night.ts";
import { SlackCommands } from "../src/integrations/slack-commands.ts";
import { createRedactor } from "../src/platform/redact.ts";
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

function bot(t: TestContext, more: Partial<BotDeps> = {}) {
  const folder = tempDir(t);
  const path = join(folder, "tonight.yml");
  writeFileSync(path, SOURCE);
  const deps: BotDeps = {
    ...{ file: "tonight.yml", folder, channel: "C0AAAAAAAA", night: () => null },
    redact: createRedactor({ MY_TOKEN: "very-secret" }, "/Users/someone"),
    queue: async () => ({ jobs: [], total: 3, read: 3, skipped: 0 }),
    ...more,
  };
  const say = (text: string, channel = deps.channel) =>
    answerCommand({ text, channel, user: "U0BBBB" }, deps);
  return { say, read: () => readFileSync(path, "utf8"), path };
}

test("a setting is changed for all to see, and shown again", async (t) => {
  const { say, read } = bot(t);
  const answer = await say("set merge: when_green");
  assert.equal(answer.forAll, true);
  assert.match(answer.text, /<@U0BBBB> changed \*merge\* from `never` to `when_green`/);
  assert.equal(parseConfig(read()).merge, "when_green");
  const shown = await say("settings");
  assert.match(shown.text, /merge: when_green/);
  assert.match(shown.text, /\n {2}repo: me\/app/);
  assert.equal(shown.forAll, undefined);
  assert.match((await say("issues")).text, /3 open issues match/);
});

test("a wrong value or another channel changes nothing", async (t) => {
  const { say, read } = bot(t);
  assert.match((await say("set merge <!channel>")).text, /didn't work.*must be one of/);
  assert.match((await say("set merge when_green", "C0OTHER000")).text, /only listen/);
  assert.match((await say("set merge")).text, /say the new value/);
  assert.match((await say("dance")).text, /What I can do/);
  assert.equal(read(), SOURCE);
});

test("a file with a secret in it is neither shown nor rewritten", async (t) => {
  const { say, read, path } = bot(t);
  const withSecret = `${SOURCE}# very-secret\n`;
  writeFileSync(path, withSecret);
  assert.doesNotMatch((await say("settings")).text, /very-secret/);
  assert.match((await say("set merge when_green")).text, /Change it by hand/);
  assert.equal(read(), withSecret);
});

test("the status says whether the night runs, stopped or ended", async (t) => {
  const start = { repo: "me/app", project: "p", local: false, startedAt: 0, stopAt: 1 };
  const state = newNight({ ...start, before: { open: 9, gate: "OK" } });
  const status = async (night: ReturnType<BotDeps["night"]>) =>
    (await bot(t, { night: () => night }).say("status")).text;
  assert.match(await status(null), /no night yet/);
  assert.match(await status({ state, running: true }), /Working since/);
  assert.match(await status({ state, running: false }), /Stopped before it finished/);
  const ended = { ...state, endedAt: 5, stopReason: "the time is up" };
  assert.match(await status({ state: ended, running: false }), /is done.*the time is up/);
  const { blocks } = await bot(t, { night: () => ({ state, running: true }) }).say("status");
  assert.match(JSON.stringify(blocks), /\*0\* fixed.*9 open at the start.*Gate passed/);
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
