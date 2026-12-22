import type { Run } from "@debt-crew/contract";
import { useEffect, useState } from "react";
import { RunHeader } from "../components/header/RunHeader.tsx";
import { IssueList } from "../components/issues/IssueList.tsx";
import { EventLog } from "../components/log/EventLog.tsx";
import { RunSettings } from "../components/settings/RunSettings.tsx";
import { Timeline } from "../components/timeline/Timeline.tsx";
import { Body, Note, Page, Problem } from "../components/ui/Page.tsx";
import { useNow } from "../hooks/useNow.ts";
import { clock, shortDay } from "../lib/format.ts";
import styles from "./RunPage.module.css";

type Props = Readonly<{ name: string; run: Run | null; failed: boolean }>;

export function RunPage({ name, run, failed }: Props) {
  // Until the asked run is here, the answer still holds the one before.
  if (run?.summary.name !== name) {
    return (
      <Page tab="runs" title={name}>
        {failed ? <Problem>This run could not be loaded.</Problem> : <Note>Loading…</Note>}
      </Page>
    );
  }
  const { startedAt } = run.summary;
  return (
    <Page tab="runs" title={`${shortDay(startedAt)}, ${clock(startedAt)}`}>
      {failed && <Problem>The crew does not answer. This is the last known state.</Problem>}
      <Body>
        <RunView run={run} />
      </Body>
    </Page>
  );
}

function RunView({ run }: Readonly<{ run: Run }>) {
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
    <>
      <RunHeader run={run} end={end} />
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
    </>
  );
}
