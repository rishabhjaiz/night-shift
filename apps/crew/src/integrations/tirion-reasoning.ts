import { type Redact, redactDeep } from "../platform/redact.ts";

export interface Step {
  time: string;
  kind: "thinking" | "action" | "result";
  tool?: string;
  text: string;
}

interface RawEvent {
  ts_unix_ms?: number;
  kind?: string;
  payload?: {
    payload?: { blocks?: { kind?: string; text?: string }[] };
    tool?: string;
    arguments?: unknown;
    output?: { output?: unknown };
    tool_result?: { tool_name?: string };
  };
}

const MAX_RESULT = 1500;

/**
 * Picks the thinking, the actions and their results out of a Tirion session. Only these are kept: the raw
 * export also holds system prompts and the owner's private Tirion memory.
 */
export function readSteps(session: string, redact: Redact): Step[] {
  const { events } = JSON.parse(session) as { events?: RawEvent[] };
  const steps = (events ?? []).flatMap(toSteps).filter((step) => step.text.trim() !== "");
  return redactDeep(steps, redact) as Step[];
}

function toSteps({ ts_unix_ms = 0, kind, payload }: RawEvent): Step[] {
  const time = new Date(ts_unix_ms).toISOString();
  if (kind === "reasoning") {
    return (payload?.payload?.blocks ?? [])
      .filter((block) => block.kind === "thinking")
      .map((block) => ({ time, kind: "thinking", text: block.text ?? "" }));
  }
  if (kind === "tool_call") {
    return [
      { time, kind: "action", tool: payload?.tool ?? "", text: describe(payload?.arguments) },
    ];
  }
  if (kind === "tool_result") {
    const output = payload?.output?.output;
    const text = typeof output === "string" ? output : (JSON.stringify(output) ?? "");
    const short = text.length > MAX_RESULT ? `${text.slice(0, MAX_RESULT)}\n[shortened]` : text;
    return [{ time, kind: "result", tool: payload?.tool_result?.tool_name ?? "", text: short }];
  }
  return [];
}

function describe(input: unknown): string {
  if (typeof input === "object" && input !== null && "command" in input) {
    return String(input.command);
  }
  return typeof input === "string" ? input : (JSON.stringify(input, null, 2) ?? "");
}

const TITLES = { thinking: "Thinking", action: "Action", result: "Result" };

export function stepsToMarkdown(title: string, steps: Step[]): string {
  const parts = steps.map((step) => {
    const tool = step.tool ? ` (${step.tool})` : "";
    const heading = `## ${step.time.slice(11, 19)} ${TITLES[step.kind]}${tool}`;
    return `${heading}\n\n${step.kind === "thinking" ? step.text.trim() : fence(step.text)}`;
  });
  return `${[`# ${title}`, "Times are in UTC.", ...parts].join("\n\n")}\n`;
}

/** A fence longer than any in the text, so the text can't end it. */
export function fence(text: string): string {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((ticks) => ticks.length));
  const ticks = "`".repeat(longest + 1);
  return `${ticks}\n${text.trimEnd()}\n${ticks}`;
}
