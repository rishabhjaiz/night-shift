import type { Run } from "@nocturnal-workers/contract";
import { useEffect, useState } from "react";
import { fetchRuns } from "../api/client.ts";

/** A run that is over. It doesn't change anymore, so it is read once. */
export function useSavedRun(name: string): Run | "loading" | "failed" {
  const [run, setRun] = useState<Run | "loading" | "failed">("loading");
  useEffect(() => {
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
