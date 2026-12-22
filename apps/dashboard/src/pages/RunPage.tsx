import type { Run, RunsAnswer } from "@debt-crew/contract";
import { useEffect, useState } from "react";
import { RunHeader } from "../components/header/RunHeader.tsx";
import { IssueList } from "../components/issues/IssueList.tsx";
import { EventLog } from "../components/log/EventLog.tsx";
import { RunSettings } from "../components/settings/RunSettings.tsx";
import { Timeline } from "../components/timeline/Timeline.tsx";
import { useNow } from "../hooks/useNow.ts";
import styles from "./Page.module.css";

const NO_ANSWER = "The crew does not answer. This is the last known state.";
const NO_RUN = "This run could not be loaded. Pick another one.";

type Props = Readonly<{
  answer: RunsAnswer | null;
  failed: boolean;
  /** The run in the address, if it names one. */
  wanted: string | null;
}>;

export function RunPage({ answer, failed, wanted }: Props) {
  if (!answer) {
    return (
      <p className={styles.empty}>
        {failed ? "The crew does not answer. Is the dashboard still running?" : "Loading the runs…"}
      </p>
    );
  }
  const { run } = answer;
  if (!run) {
    return (
      <p className={styles.empty}>
        {failed && wanted !== null
          ? NO_RUN
          : "There is no run to show yet. Start one with npm run crew. It appears here once the untouched code has passed its tests."}
      </p>
    );
  }
  const { name } = run.summary;
  const problem = wanted !== null && wanted !== name ? NO_RUN : NO_ANSWER;
  // Another run starts fresh: nothing open, nothing left over from the one before.
  return <RunView key={name} run={run} problem={failed ? problem : null} />;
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
