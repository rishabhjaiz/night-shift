import type { IssuesAnswer, ReasoningAnswer, RunsAnswer } from "@nocturnal-workers/contract";
import { dataAddress } from "../lib/route.ts";

/** Whether this is the copy that `npm run site` made. It has files and no server, and never changes. */
export const isSavedCopy = (): boolean =>
  document.querySelector('meta[name="saved-copy"]') !== null;

async function get(name: string, params: Record<string, string>, signal: AbortSignal) {
  const path = dataAddress(name, params, isSavedCopy());
  const answer = await fetch(path, { signal });
  if (!answer.ok) throw new Error(`${path} answered ${answer.status}`);
  return answer;
}

/** As text, so that the caller can see cheaply whether anything changed. */
export async function fetchRuns(run: string | null, signal: AbortSignal): Promise<string> {
  return (await get("runs", run === null ? {} : { run }, signal)).text();
}

export async function fetchIssues(signal: AbortSignal): Promise<IssuesAnswer> {
  return (await get("issues", {}, signal)).json() as Promise<IssuesAnswer>;
}

export async function fetchReasoning(
  run: string,
  job: string,
  number: number,
  signal: AbortSignal,
): Promise<ReasoningAnswer> {
  const params = { run, job, try: String(number) };
  return (await get("reasoning", params, signal)).json() as Promise<ReasoningAnswer>;
}

/** The data the server put into the page. Null under `vite dev`, where nobody does that. */
export function embeddedRuns(): RunsAnswer | null {
  const text = document.getElementById("data")?.textContent;
  return text ? (JSON.parse(text) as RunsAnswer) : null;
}
