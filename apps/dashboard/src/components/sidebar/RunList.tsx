import type { RunSummary } from "@debt-crew/contract";
import { laneColor } from "../../lib/agents.ts";
import { clock, day, duration } from "../../lib/format.ts";
import { resultLine } from "../../lib/outcomes.ts";
import { address } from "../../lib/route.ts";
import { stripPieces } from "../../lib/timeline.ts";
import styles from "./Sidebar.module.css";

type Props = Readonly<{ runs: RunSummary[]; current: string | null; tab: "runs" | "brief" }>;

/** Runs by day, the newest first. */
export function RunList({ runs, current, tab }: Props) {
  if (runs.length === 0) {
    return (
      <p className={styles.nothing}>
        {tab === "runs" ? "No runs yet." : "No night has finished yet."}
      </p>
    );
  }
  return [...Map.groupBy(runs, (run) => day(run.startedAt))].map(([name, runsOfDay]) => (
    <section key={name}>
      <h2>{name}</h2>
      {runsOfDay.map(({ name: run, repo, startedAt, endedAt, outcomes, strip }) => (
        <a key={run} href={address(tab, run)} aria-current={run === current ? "page" : undefined}>
          <div className={styles.line}>
            <b>{clock(startedAt)}</b>
            <span>{endedAt === null ? "Running now" : duration(endedAt - startedAt)}</span>
          </div>
          <div>{repo.slice(repo.indexOf("/") + 1)}</div>
          <span>{resultLine(outcomes, endedAt === null)}</span>
          {tab === "runs" && <Strip strip={strip} />}
        </a>
      ))}
    </section>
  ));
}

function Strip({ strip }: Pick<RunSummary, "strip">) {
  return (
    <div className={styles.strip}>
      {stripPieces(strip).map(({ lane, parts }, place) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: a piece is nothing but its place.
          key={place}
          style={{ flex: parts, background: lane ? laneColor(lane) : undefined }}
        />
      ))}
    </div>
  );
}
