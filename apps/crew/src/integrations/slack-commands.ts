import { callSlack, SlackError } from "./slack.ts";

/** What someone typed after the bot's slash command. */
export interface SlackCommand {
  text: string;
  channel: string;
  user: string;
}

export interface SlackAnswer {
  /** Slack markup. Anything from outside must have gone through `escapeSlack`. */
  text: string;
  /** Slack's Block Kit, for an answer that is more than text. */
  blocks?: Record<string, unknown>[];
  /** Otherwise only the person who asked sees it. */
  forAll?: boolean;
}

interface Envelope {
  type?: string;
  envelope_id?: string;
  payload?: Record<string, unknown>;
}

interface Options {
  appToken: string;
  answer: (command: SlackCommand) => Promise<SlackAnswer>;
  onProblem: (message: string) => void;
  onReady?: () => void;
  /** For tests. */
  baseUrl?: string;
  answerUrl?: string;
  socketUrls?: string[];
  renewMs?: number;
}

/** Whoever is on the other end can send commands, so it has to be Slack. */
const SOCKET_URLS = ["wss://wss-primary.slack.com/link/", "wss://wss-backup.slack.com/link/"];

/** Our own copy of the address. From Slack's answer it only takes the values after the `?`. */
function trustedAddress(address: string, trusted: string[]): string {
  const start = trusted.find((url) => address.startsWith(`${url}?`));
  if (!start) throw new SlackError("the address of the connection is not Slack's");
  const { searchParams } = new URL(address);
  const values = [...searchParams].map(
    ([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
  );
  return `${start}?${values.join("&")}`;
}

const HELLO_MS = 15_000;
const MOST_WAIT_MS = 60_000;
/** A dead connection looks like a quiet one, for example after this computer slept. */
const RENEW_MS = 10 * 60_000;

/**
 * Listens for slash commands in Slack's Socket Mode. This computer opens the connection, so nothing
 * has to be reachable from the internet.
 */
export class SlackCommands {
  private readonly options: Options;
  private readonly stopping = new AbortController();
  private current: WebSocket | null = null;

  constructor(options: Options) {
    this.options = options;
  }

  /** Runs until `stop`. Throws only if the first connection fails, as with a wrong token. */
  async listen(): Promise<void> {
    await this.renew();
    this.options.onReady?.();
    let wait = 1000;
    while (!this.stopping.signal.aborted) {
      if (this.current) await this.untilOld(this.current);
      if (this.stopping.signal.aborted) return;
      try {
        await this.renew();
        wait = 1000;
      } catch (error) {
        this.current?.close();
        this.current = null;
        this.options.onProblem(`Slack: ${(error as Error).message}. Trying again`);
        await this.pause(wait);
        wait = Math.min(wait * 2, MOST_WAIT_MS);
      }
    }
  }

  stop(): void {
    this.stopping.abort();
    this.current?.close();
  }

  private pause(ms: number): Promise<void> {
    const { signal } = this.stopping;
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  /** The new connection is ready before the old one closes, so no command falls in between. */
  private async renew(): Promise<void> {
    const { appToken, baseUrl, socketUrls = SOCKET_URLS } = this.options;
    const type = "application/x-www-form-urlencoded";
    const { url } = await callSlack(appToken, "apps.connections.open", "", type, baseUrl);
    const socket = new WebSocket(trustedAddress(String(url), socketUrls));
    await new Promise<void>((resolve, reject) => {
      const fail = () => {
        socket.close();
        reject(new SlackError("the connection failed"));
      };
      const timer = setTimeout(fail, HELLO_MS);
      socket.addEventListener("error", fail);
      socket.addEventListener("close", () => {
        clearTimeout(timer);
        fail();
      });
      socket.addEventListener("message", ({ data }) => {
        const envelope = JSON.parse(String(data)) as Envelope;
        if (envelope.type === "hello") {
          clearTimeout(timer);
          resolve();
        } else if (envelope.type === "disconnect") socket.dispatchEvent(new Event("old"));
        else void this.receive(socket, envelope);
      });
    });
    this.current?.close();
    this.current = socket;
    if (this.stopping.signal.aborted) socket.close();
  }

  private untilOld(socket: WebSocket): Promise<void> {
    if (socket.readyState !== WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, this.options.renewMs ?? RENEW_MS);
      for (const event of ["old", "close"]) {
        socket.addEventListener(event, () => {
          clearTimeout(timer);
          resolve();
        });
      }
    });
  }

  private async receive(socket: WebSocket, envelope: Envelope): Promise<void> {
    const { type, envelope_id: id, payload = {} } = envelope;
    if (!id) return;
    // Slack waits 3 seconds for this. The answer itself may take longer.
    socket.send(JSON.stringify({ envelope_id: id }));
    if (type !== "slash_commands") return;
    try {
      const { forAll, ...message } = await this.options.answer({
        text: String(payload.text ?? ""),
        channel: String(payload.channel_id),
        user: String(payload.user_id),
      });
      await this.reply(String(payload.response_url), message, forAll === true);
    } catch (error) {
      this.options.onProblem(`Slack: an answer was not sent: ${(error as Error).message}`);
    }
  }

  private async reply(url: string, message: SlackAnswer, forAll: boolean): Promise<void> {
    if (!url.startsWith(this.options.answerUrl ?? "https://hooks.slack.com/")) {
      throw new SlackError("the address for the answer is not Slack's");
    }
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ response_type: forAll ? "in_channel" : "ephemeral", ...message }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new SlackError(`status ${response.status}`);
  }
}
