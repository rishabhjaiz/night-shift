import type { RunSummary } from "@debt-crew/contract";
import { runAddress } from "../../hooks/usePickedRun.ts";
import { laneColor } from "../../lib/agents.ts";
import { clock, day, duration, shortDay } from "../../lib/format.ts";
import { resultLine } from "../../lib/outcomes.ts";
import { stripPieces } from "../../lib/timeline.ts";
import styles from "./RunPicker.module.css";

type Props = Readonly<{ runs: RunSummary[]; current: string }>;

/** All saved runs: a list by day, or one menu on a phone. */
export function RunPicker({ runs, current }: Props) {
  const days = [...Map.groupBy(runs, (run) => day(run.startedAt))];
  return (
    <aside className={styles.side}>
      <div className={styles.brand}>Debt Crew</div>
      <select
        className={styles.menu}
        aria-label="Run"
        value={current}
        onChange={(event) => {
          location.hash = runAddress(event.target.value);
        }}
      >
        {runs.map(({ name, startedAt, endedAt, outcomes }) => (
          <option key={name} value={name}>
            {`${shortDay(startedAt)} ${clock(startedAt)}, ${resultLine(outcomes, endedAt === null)}`}
          </option>
        ))}
      </select>
      <nav className={styles.list} aria-label="Runs">
        {days.map(([name, runsOfDay]) => (
          <section key={name}>
            <h2>{name}</h2>
            {runsOfDay.map((run) => (
              <RunLink key={run.name} run={run} isCurrent={run.name === current} />
            ))}
          </section>
        ))}
      </nav>
    </aside>
  );
}

function RunLink({ run, isCurrent }: Readonly<{ run: RunSummary; isCurrent: boolean }>) {
  const { name, repo, startedAt, endedAt, outcomes, strip } = run;
  return (
    <a href={runAddress(name)} aria-current={isCurrent ? "page" : undefined}>
      <div className={styles.line}>
        <b>{clock(startedAt)}</b>
        <span>{endedAt === null ? "Running now" : duration(endedAt - startedAt)}</span>
      </div>
      <div>{repo.slice(repo.indexOf("/") + 1)}</div>
      <span>{resultLine(outcomes, endedAt === null)}</span>
      <div className={styles.strip}>
        {stripPieces(strip).map(({ lane, parts }, place) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: a piece is nothing but its place.
            key={place}
            style={{ flex: parts, background: lane ? laneColor(lane) : undefined }}
          />
        ))}
      </div>
    </a>
  );
}
