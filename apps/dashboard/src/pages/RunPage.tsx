import type { Run, RunSummary } from "@nocturnal-workers/contract";
import { useEffect } from "react";
import { EventLog } from "../components/log/EventLog.tsx";
import { RunLimits } from "../components/settings/RunLimits.tsx";
import { RunSettings } from "../components/settings/RunSettings.tsx";
import { Night } from "../components/story/Night.tsx";
import { PowerCuts } from "../components/story/PowerCuts.tsx";
import { TimeSpent } from "../components/story/TimeSpent.tsx";
import { BigNumber } from "../components/ui/BigNumber.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { useNow } from "../hooks/useNow.ts";
import { clock, count, duration, shortDay } from "../lib/format.ts";
import { needsYouCount } from "../lib/outcomes.ts";
import { headline, opening, timePerIssue } from "../lib/story.ts";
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
  return <RunView run={run} failed={failed} />;
}

function RunView({ run, failed }: Readonly<{ run: Run; failed: boolean }>) {
  const { segments, events, settings } = run.details;
  const { startedAt, endedAt } = run.summary;
  const time = useNow(endedAt) - startedAt;
  const about =
    endedAt === null
      ? `Running for ${duration(time)}`
      : `Ran for ${duration(time)}, until ${clock(endedAt)}`;

  useEffect(() => {
    // Not returned: in new browsers this gives a promise, and React would take it for a clean-up.
    void scrollTo(0, 0);
  }, []);

  return (
    <Page tab="runs" title={`${shortDay(startedAt)}, ${clock(startedAt)}`} about={about}>
      {failed && <Problem>The crew does not answer. This is the last known state.</Problem>}
      <div className={styles.run}>
        <Card>
          <h2 className={styles.result}>{headline(run.summary, endedAt === null)}</h2>
          <p className={styles.opening}>{opening(run)}</p>
        </Card>
        <Numbers summary={run.summary} time={time} />
        <PowerCuts run={run} />
        <TimeSpent segments={segments} />
        <Night run={run} />
        <Card>
          <details>
            <summary>Limits and settings</summary>
            <RunLimits details={run.details} time={time} />
            <RunSettings text={settings} />
          </details>
        </Card>
        <Card>
          <EventLog events={events} />
        </Card>
      </div>
    </Page>
  );
}

function Numbers({ summary, time }: Readonly<{ summary: RunSummary; time: number }>) {
  const { fixed, outcomes } = summary;
  const each = timePerIssue(fixed, time);
  const needsYou = needsYouCount(outcomes);
  const worked = outcomes.filter(
    (outcome) => outcome !== "has-pr" && outcome !== "left-alone",
  ).length;
  return (
    <div className={styles.numbers}>
      <BigNumber
        title="Issues fixed"
        value={String(fixed)}
        foot={`In ${count(worked, "batch", "batches")} of work`}
      />
      <BigNumber
        title="Average per issue"
        value={each === null ? "–" : duration(each)}
        foot={each === null ? "Nothing is fixed yet" : "The whole run, waiting included"}
      />
      <BigNumber
        title="Needs you"
        value={String(needsYou)}
        alert={needsYou > 0}
        foot={needsYou > 0 ? "Marked red below" : "Nothing to do for you"}
      />
    </div>
  );
}
