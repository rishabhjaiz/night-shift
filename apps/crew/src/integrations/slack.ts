import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import type { Redact } from "../platform/redact.ts";

interface Message {
  text: string;
  /** "channel" starts or leaves the thread, "both" also shows a thread reply in the channel. */
  place: "channel" | "thread" | "both";
  /** An image to upload into the thread. */
  file?: string;
  sent: boolean;
}

interface Outbox {
  thread: string | null;
  messages: Message[];
}

export class SlackError extends Error {}

const API = "https://slack.com/api";

export async function callSlack(
  token: string,
  method: string,
  body: BodyInit,
  type: string,
  baseUrl = API,
): Promise<Record<string, unknown>> {
  const response = await fetch(`${baseUrl}/${method}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": type },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (answer.ok !== true) {
    throw new SlackError(`Slack said: ${answer.error ?? `status ${response.status}`}`);
  }
  return answer;
}

export class SlackClient {
  private readonly token: string;
  private readonly channel: string;
  private readonly baseUrl: string;

  constructor(token: string, channel: string, baseUrl = API) {
    this.token = token;
    this.channel = channel;
    this.baseUrl = baseUrl;
  }

  private call(method: string, body: BodyInit, type: string): Promise<Record<string, unknown>> {
    return callSlack(this.token, method, body, type, this.baseUrl);
  }

  /** Returns the message's id, which is also the name of its thread. */
  async post(text: string, thread: string | null, alsoInChannel = false): Promise<string> {
    const answer = await this.call(
      "chat.postMessage",
      JSON.stringify({
        channel: this.channel,
        text,
        unfurl_links: false,
        unfurl_media: false,
        ...(thread ? { thread_ts: thread, reply_broadcast: alsoInChannel } : {}),
      }),
      "application/json; charset=utf-8",
    );
    return String(answer.ts);
  }

  async upload(file: string, title: string, thread: string | null): Promise<void> {
    const form = "application/x-www-form-urlencoded";
    const bytes = readFileSync(file);
    const size = { filename: basename(file), length: String(bytes.length) };
    const place = await this.call("files.getUploadURLExternal", new URLSearchParams(size), form);
    const response = await fetch(String(place.upload_url), {
      method: "POST",
      body: new Uint8Array(bytes),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new SlackError(`Slack refused the file: status ${response.status}`);
    await this.call(
      "files.completeUploadExternal",
      new URLSearchParams({
        files: JSON.stringify([{ id: place.file_id, title }]),
        channel_id: this.channel,
        ...(thread ? { thread_ts: thread } : {}),
      }),
      form,
    );
  }
}

/**
 * Keeps every message in a file until Slack has it. Slack being down never stops the night, and a
 * restart goes on in the same thread.
 */
export class SlackThread {
  private readonly box: Outbox;
  private readonly file: string;
  private readonly client: SlackClient | null;
  private readonly redact: Redact;
  private readonly onProblem: (message: string) => void;
  private sending: Promise<void> = Promise.resolve();
  private lastProblem = "";

  constructor(
    file: string,
    client: SlackClient | null,
    redact: Redact,
    onProblem: (message: string) => void,
  ) {
    this.file = file;
    this.client = client;
    this.redact = redact;
    this.onProblem = onProblem;
    this.box = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as Outbox)
      : { thread: null, messages: [] };
  }

  private save(): void {
    writeFileSync(`${this.file}.tmp`, JSON.stringify(this.box, null, 2));
    renameSync(`${this.file}.tmp`, this.file);
  }

  /** `text` is Slack markup. Anything from outside must have gone through `escapeSlack`. */
  add(text: string, place: Message["place"], file?: string): void {
    if (!this.client) return;
    this.box.messages.push({
      text: this.redact(text),
      place,
      sent: false,
      ...(file ? { file } : {}),
    });
    this.save();
    void this.flush();
  }

  /** Sends what is waiting, in order. Never throws. */
  flush(): Promise<void> {
    this.sending = this.sending.then(() => this.sendAll());
    return this.sending;
  }

  get waiting(): number {
    return this.box.messages.filter((message) => !message.sent).length;
  }

  private async sendAll(): Promise<void> {
    if (!this.client) return;
    for (const message of this.box.messages) {
      if (message.sent) continue;
      try {
        if (message.file) await this.client.upload(message.file, message.text, this.box.thread);
        else await this.send(this.client, message);
        message.sent = true;
        this.save();
        this.lastProblem = "";
      } catch (error) {
        const problem = (error as Error).message;
        if (problem !== this.lastProblem) this.onProblem(problem);
        this.lastProblem = problem;
        // A lost picture must not hold back the messages after it.
        if (message.file) {
          message.sent = true;
          this.save();
          continue;
        }
        return;
      }
    }
  }

  private async send(client: SlackClient, message: Message): Promise<void> {
    const { thread } = this.box;
    const id = await client.post(
      message.text,
      message.place === "channel" ? null : thread,
      message.place === "both",
    );
    // The first message of the night starts the thread.
    if (thread === null) this.box.thread = id;
  }
}
