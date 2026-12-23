import type { RunsAnswer } from "@nocturnal-workers/contract";
import { useEffect, useRef, useState } from "react";
import { embeddedRuns, fetchRuns, isSavedCopy } from "../api/client.ts";

const EVERY_MS = 3000;

/** All runs and the picked one, read again every few seconds. Without a pick, the newest one. */
export function useRuns(picked: string | null): { answer: RunsAnswer | null; failed: boolean } {
  const [answer, setAnswer] = useState(embeddedRuns);
  const [failed, setFailed] = useState(false);
  const last = useRef("");
  const newest = useRef<string | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    const load = async () => {
      try {
        const text = await fetchRuns(picked ?? newest.current, stop.signal);
        if (text !== last.current) {
          const next = JSON.parse(text) as RunsAnswer;
          newest.current = next.runs[0]?.name ?? null;
          setAnswer(next);
        }
        last.current = text;
        setFailed(false);
      } catch {
        // The newest run may be gone, so the next question names none.
        newest.current = null;
        if (!stop.signal.aborted) setFailed(true);
      }
    };
    void load();
    const timer = isSavedCopy() ? undefined : setInterval(load, EVERY_MS);
    return () => {
      clearInterval(timer);
      stop.abort();
    };
  }, [picked]);

  return { answer, failed };
}
