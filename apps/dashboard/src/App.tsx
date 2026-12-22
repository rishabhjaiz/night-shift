import type { Run } from "@debt-crew/contract";
import { useEffect, useState } from "react";
import styles from "./App.module.css";
import { RunHeader } from "./components/header/RunHeader.tsx";
import { IssueList } from "./components/issues/IssueList.tsx";
import { EventLog } from "./components/log/EventLog.tsx";
import { RunSettings } from "./components/settings/RunSettings.tsx";
import { RunPicker } from "./components/sidebar/RunPicker.tsx";
import { Timeline } from "./components/timeline/Timeline.tsx";
import { useNow } from "./hooks/useNow.ts";
import { usePickedRun } from "./hooks/usePickedRun.ts";
import { useRuns } from "./hooks/useRuns.ts";

export function App() {
  const picked = usePickedRun();
  const { answer, failed } = useRuns(picked);
  if (!answer) {
    return (
      <p className={styles.empty}>
        {failed ? "The crew does not answer. Is the dashboard still running?" : "Loading the runs…"}
      </p>
    );
  }
  const { runs, run } = answer;
  const isOther = picked !== null && picked !== run.summary.name;
  const problem = isOther
    ? "This run could not be loaded. Pick another one."
    : "The crew does not answer. This is the last known state.";
  return (
    <div className={styles.page}>
      <RunPicker runs={runs} current={run.summary.name} />
      {/* Another run starts fresh: nothing open, nothing left over from the one before. */}
      <RunView key={run.summary.name} run={run} problem={failed ? problem : null} />
    </div>
  );
}

function RunView({ run, problem }: Readonly<{ run: Run; problem: string | null }>) {
  const { jobs, segments, restarts, events, settings } = run.details;
  const { startedAt, endedAt } = run.summary;
  const end = useNow(endedAt);
  /** Undefined until someone opens or closes an issue. Until then, the newest one is open. */
  const [chosen, setChosen] = useState<string | null>();
  const newest = jobs.findLast((job) => job.tries > 0)?.id;
  const open = chosen === undefined ? newest : chosen;

  useEffect(() => {
    // Not returned: in new browsers this gives a promise, and React would take it for a clean-up.
    void scrollTo(0, 0);
  }, []);

  return (
    <main className={styles.main}>
      <RunHeader run={run} end={end} problem={problem} />
      {segments.length > 0 && (
        <Timeline
          segments={segments}
          restarts={restarts}
          start={startedAt}
          end={end}
          openJob={jobs.find((job) => job.id === open) ?? null}
          onOpen={setChosen}
        />
      )}
      <div className={styles.desk}>
        <IssueList run={run} open={open ?? null} onOpen={setChosen} />
        <RunSettings text={settings} />
      </div>
      <EventLog events={events} />
    </main>
  );
}
