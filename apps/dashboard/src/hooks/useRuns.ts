import type { RunsAnswer } from "@debt-crew/contract";
import { useEffect, useRef, useState } from "react";
import { embeddedRuns, fetchRuns } from "../api/client.ts";

const EVERY_MS = 3000;

/** All runs and the picked one, read again every few seconds. */
export function useRuns(picked: string | null): { answer: RunsAnswer | null; failed: boolean } {
  const [answer, setAnswer] = useState(embeddedRuns);
  const [failed, setFailed] = useState(false);
  const last = useRef("");

  useEffect(() => {
    const stop = new AbortController();
    const load = async () => {
      try {
        const text = await fetchRuns(picked, stop.signal);
        if (text !== last.current) setAnswer(JSON.parse(text) as RunsAnswer);
        last.current = text;
        setFailed(false);
      } catch {
        if (!stop.signal.aborted) setFailed(true);
      }
    };
    void load();
    const timer = setInterval(load, EVERY_MS);
    return () => {
      clearInterval(timer);
      stop.abort();
    };
  }, [picked]);

  return { answer, failed };
}
