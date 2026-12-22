import type { RunSummary } from "@debt-crew/contract";
import { ListGroup, ListRow } from "../components/list/List.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { clock, day, duration } from "../lib/format.ts";
import { resultLine } from "../lib/outcomes.ts";
import { address } from "../lib/route.ts";

type Props = Readonly<{ runs: RunSummary[] | null; failed: boolean }>;

/** All saved runs by day, the newest first. */
export function RunsPage({ runs, failed }: Props) {
  return (
    <Page tab="runs">
      {failed && <Problem>The dashboard does not answer. Is it still running?</Problem>}
      {runs?.length === 0 && (
        <Note>
          No runs yet. Start one with <code>npm run crew</code>. It appears here once the untouched
          code has passed its tests.
        </Note>
      )}
      {[...Map.groupBy(runs ?? [], (run) => day(run.startedAt))].map(([name, runsOfDay]) => (
        <ListGroup key={name} title={name}>
          {runsOfDay.map(({ name: run, repo, startedAt, endedAt, outcomes }) => (
            <ListRow
              key={run}
              href={address("runs", run)}
              title={`${clock(startedAt)}, ${resultLine(outcomes, endedAt === null)}`}
              about={repo}
              end={endedAt === null ? "Running" : duration(endedAt - startedAt)}
            />
          ))}
        </ListGroup>
      ))}
    </Page>
  );
}
