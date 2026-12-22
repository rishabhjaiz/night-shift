import type { ReasoningAnswer } from "@nocturnal-workers/contract";
import { useEffect, useState } from "react";
import { fetchReasoning } from "../api/client.ts";

type Reasoning = ReasoningAnswer | "loading" | "failed";

/** How Tirion worked on one try. `version` changes when there may be more to read. */
export function useReasoning(run: string, job: string, number: number, version: number): Reasoning {
  const [reasoning, setReasoning] = useState<Reasoning>("loading");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `version` only says when to read again.
  useEffect(() => {
    const stop = new AbortController();
    fetchReasoning(run, job, number, stop.signal)
      .then(setReasoning)
      .catch(() => {
        if (!stop.signal.aborted) setReasoning("failed");
      });
    return () => stop.abort();
  }, [run, job, number, version]);

  return reasoning;
}
