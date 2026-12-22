import type { Run } from "@nocturnal-workers/contract";
import { useEffect } from "react";
import { EventLog } from "../components/log/EventLog.tsx";
import { RunLimits } from "../components/settings/RunLimits.tsx";
import { RunSettings } from "../components/settings/RunSettings.tsx";
import { Night } from "../components/story/Night.tsx";
import { TimeSpent } from "../components/story/TimeSpent.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { useNow } from "../hooks/useNow.ts";
import { clock, shortDay } from "../lib/format.ts";
import { headline, opening } from "../lib/story.ts";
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
      <RunView run={run} />
    </Page>
  );
}

function RunView({ run }: Readonly<{ run: Run }>) {
  const { segments, events, settings } = run.details;
  const { startedAt, endedAt } = run.summary;
  const end = useNow(endedAt);

  useEffect(() => {
    // Not returned: in new browsers this gives a promise, and React would take it for a clean-up.
    void scrollTo(0, 0);
  }, []);

  return (
    <div className={styles.run}>
      <Card>
        <h2 className={styles.result}>{headline(run.summary, endedAt === null)}</h2>
        <p className={styles.opening}>{opening(run)}</p>
        <TimeSpent segments={segments} />
      </Card>
      <Night run={run} />
      <Card>
        <details>
          <summary>Limits and settings</summary>
          <RunLimits details={run.details} time={end - startedAt} />
          <RunSettings text={settings} />
        </details>
      </Card>
      <Card>
        <EventLog events={events} />
      </Card>
    </div>
  );
}
