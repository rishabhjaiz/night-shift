import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { SlackMessage } from "../domain/slack-message.ts";
import { type Redact, redactDeep } from "../platform/redact.ts";

interface Outbox {
  messages: (SlackMessage & { sent: boolean })[];
  /** Slack's ID of the first message. The later ones are replies to it. */
  thread?: string;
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

  /** Gives Slack's ID of the message. With `thread`, it is a reply to that message. */
  async post({ text, blocks }: SlackMessage, thread?: string): Promise<string | undefined> {
    const { ts } = await callSlack(
      this.token,
      "chat.postMessage",
      JSON.stringify({
        channel: this.channel,
        text,
        ...(blocks.length > 0 ? { blocks } : {}),
        ...(thread ? { thread_ts: thread } : {}),
        unfurl_links: false,
        unfurl_media: false,
      }),
      "application/json; charset=utf-8",
      this.baseUrl,
    );
    return typeof ts === "string" ? ts : undefined;
  }
}

/** Keeps every message in a file until Slack has it. Slack being down never stops the night. */
export class SlackOutbox {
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
      : { messages: [] };
  }

  private save(): void {
    writeFileSync(`${this.file}.tmp`, JSON.stringify(this.box, null, 2));
    renameSync(`${this.file}.tmp`, this.file);
  }

  /** Anything from outside in the message must have gone through `escapeSlack`. */
  add(message: SlackMessage): void {
    if (!this.client) return;
    this.box.messages.push({ ...(redactDeep(message, this.redact) as SlackMessage), sent: false });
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

  /** If the first message was deleted, the report still has to arrive, so it goes to the channel. */
  private async reply(client: SlackClient, message: SlackMessage): Promise<string | undefined> {
    const { thread } = this.box;
    try {
      return await client.post(message, thread);
    } catch (error) {
      if (!thread || !(error instanceof SlackError) || !/thread|message/.test(error.message)) {
        throw error;
      }
      return client.post(message);
    }
  }

  private async sendAll(): Promise<void> {
    if (!this.client) return;
    for (const message of this.box.messages) {
      if (message.sent) continue;
      try {
        const id = await this.reply(this.client, message);
        if (id && !this.box.messages.some(({ sent }) => sent)) this.box.thread = id;
        message.sent = true;
        this.save();
        this.lastProblem = "";
      } catch (error) {
        const problem = (error as Error).message;
        if (problem !== this.lastProblem) this.onProblem(problem);
        this.lastProblem = problem;
        return;
      }
    }
  }
}
