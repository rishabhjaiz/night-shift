import type { Run } from "@debt-crew/contract";
import { useEffect, useState } from "react";
import { fetchRuns } from "../api/client.ts";

/** A run that is over. It doesn't change anymore, so it is read once. */
export function useSavedRun(name: string | null): Run | "loading" | "failed" {
  const [run, setRun] = useState<Run | "loading" | "failed">("loading");
  useEffect(() => {
    if (name === null) return;
    const stop = new AbortController();
    fetchRuns(name, stop.signal)
      .then((text) => setRun((JSON.parse(text) as { run: Run }).run))
      .catch(() => {
        if (!stop.signal.aborted) setRun("failed");
      });
    return () => stop.abort();
  }, [name]);
  return run;
}
