import { appendFileSync, existsSync, mkdirSync, readFileSync, truncateSync } from "node:fs";
import { join } from "node:path";
import { oneLine, type Redact, redactDeep } from "../platform/redact.ts";

export interface CrewEvent {
  seq: number;
  time: string;
  agent: string;
  type: string;
  message: string;
  job?: string;
  /** What the readable log shows next to the agent, such as the file and rule. */
  subject?: string;
  data?: unknown;
}

export type NewEvent = Omit<CrewEvent, "seq" | "time">;

/** A crash can leave half a line at the end. Any other unreadable line is real damage. */
export function readEvents(file: string): CrewEvent[] {
  if (!existsSync(file)) return [];
  const lines = readFileSync(file, "utf8").split("\n");
  lines.pop();
  return lines.map((line) => JSON.parse(line) as CrewEvent);
}

function dropHalfLine(file: string): void {
  if (!existsSync(file)) return;
  const bytes = readFileSync(file);
  const end = bytes.lastIndexOf("\n") + 1;
  if (end < bytes.length) truncateSync(file, end);
}

export class RunLog {
  private readonly eventsFile: string;
  private readonly textFile: string;
  private readonly redact: Redact;
  private readonly now: () => Date;
  private seq: number;

  constructor(dir: string, redact: Redact, now: () => Date = () => new Date()) {
    mkdirSync(dir, { recursive: true });
    this.eventsFile = join(dir, "events.jsonl");
    this.textFile = join(dir, "night-shift.log");
    this.redact = redact;
    this.now = now;
    dropHalfLine(this.eventsFile);
    dropHalfLine(this.textFile);
    this.seq = readEvents(this.eventsFile).at(-1)?.seq ?? 0;
  }

  add(event: NewEvent): CrewEvent {
    const now = this.now();
    const clean = redactDeep(event, this.redact) as NewEvent;
    const full: CrewEvent = {
      seq: ++this.seq,
      time: now.toISOString(),
      ...clean,
      message: oneLine(clean.message),
    };
    appendFileSync(this.eventsFile, `${JSON.stringify(full)}\n`);
    appendFileSync(this.textFile, `${formatLine(full, now)}\n`);
    return full;
  }
}

function formatLine(event: CrewEvent, time: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  const date = `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
  const clock = `${two(time.getHours())}:${two(time.getMinutes())}:${two(time.getSeconds())}`;
  const subject = event.subject ? `${oneLine(event.subject)}  ` : "";
  return `${date} ${clock} ${event.agent.padEnd(9)} ${subject}${event.message}`;
}
