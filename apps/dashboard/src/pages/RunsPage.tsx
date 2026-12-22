import type { RunSummary } from "@nocturnal-workers/contract";
import { Moon } from "lucide-react";
import { Card } from "../components/ui/Card.tsx";
import { Arrow } from "../components/ui/LinkButton.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { clock, count, day, duration } from "../lib/format.ts";
import { resultLine } from "../lib/outcomes.ts";
import { address } from "../lib/route.ts";
import styles from "./RunsPage.module.css";

type Props = Readonly<{ runs: RunSummary[] | null; failed: boolean }>;

/** All saved runs by day, the newest first. */
export function RunsPage({ runs, failed }: Props) {
  return (
    <Page
      tab="runs"
      about={runs ? `${count(runs.length, "saved run")}, the newest first` : undefined}
    >
      {failed && <Problem>The dashboard does not answer. Is it still running?</Problem>}
      {runs?.length === 0 && (
        <Note>
          No runs yet. Start one with <code>npm run crew</code>. It appears here once the untouched
          code has passed its tests.
        </Note>
      )}
      {[...Map.groupBy(runs ?? [], (run) => day(run.startedAt))].map(([name, runsOfDay]) => (
        <Card key={name} title={name}>
          <ul className={styles.runs}>
            {runsOfDay.map((run) => (
              <li key={run.name}>
                <Moon size={18} strokeWidth={1.75} />
                <div>
                  <a href={address("runs", run.name)}>{resultLine(run, run.endedAt === null)}</a>
                  <p>
                    {`${run.repo}, ${clock(run.startedAt)}`}
                    {run.endedAt === null
                      ? ", still running"
                      : ` to ${clock(run.endedAt)}, ${duration(run.endedAt - run.startedAt)}`}
                  </p>
                </div>
                <Arrow href={address("runs", run.name)} label="Open the run" />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </Page>
  );
}
