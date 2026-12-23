import type { IssuesAnswer } from "@nocturnal-workers/contract";
import { useEffect, useState } from "react";
import { fetchIssues, isSavedCopy } from "../api/client.ts";

const EVERY_MS = 60_000;
const NO_ANSWER = "The dashboard does not answer. Is it still running?";

/** SonarQube's open issues. Null until the first answer. */
export function useIssues(): IssuesAnswer | null {
  const [answer, setAnswer] = useState<IssuesAnswer | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    const load = () =>
      fetchIssues(stop.signal)
        .then(setAnswer)
        .catch(() => {
          if (stop.signal.aborted) return;
          setAnswer((last) => ({ list: last?.list ?? null, problem: NO_ANSWER }));
        });
    void load();
    const timer = isSavedCopy() ? undefined : setInterval(load, EVERY_MS);
    return () => {
      clearInterval(timer);
      stop.abort();
    };
  }, []);
  return answer;
}
