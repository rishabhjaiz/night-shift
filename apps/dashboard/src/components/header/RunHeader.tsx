import type { Run, RunDetails } from "@debt-crew/contract";
import { clock, day, duration, usd } from "../../lib/format.ts";
import { resultLine } from "../../lib/outcomes.ts";
import styles from "./RunHeader.module.css";
import { Stat } from "./Stat.tsx";

type Props = Readonly<{
  run: Run;
  /** The end of the run, or now. */
  end: number;
  /** Why this may be out of date. */
  problem: string | null;
}>;

/** The answer first: what came out, when, and how much of each limit it took. */
export function RunHeader({ run, end, problem }: Props) {
  const { summary, details } = run;
  const { repo, startedAt, endedAt, outcomes } = summary;
  const running = endedAt === null;
  const until = running ? "" : ` to ${clock(endedAt)}`;
  const { limits, tirionRuns } = details;
  const time = end - startedAt;
  return (
    <header>
      <h1 className={styles.result}>{resultLine(outcomes, running)}</h1>
      <p className={styles.when}>
        {`${repo}, ${day(startedAt)}, ${clock(startedAt)}${until}. ${whyItEnded(details, running)}`}
      </p>
      {problem && (
        <p className={styles.lost} role="status">
          {problem}
        </p>
      )}
      <dl className={styles.stats}>
        <Stat
          name="Time"
          value={duration(time)}
          note={`of ${duration(limits.stopAfterMs)}`}
          share={time / limits.stopAfterMs}
        />
        <Stat
          name="Tirion runs"
          value={tirionRuns}
          note={`of ${limits.tirionRuns}`}
          share={tirionRuns / limits.tirionRuns}
        />
        <Spend {...details} />
        <OpenIssues {...details} />
      </dl>
    </header>
  );
}

function whyItEnded({ stopReason, open }: RunDetails, running: boolean): string {
  if (stopReason) return `Stopped because ${stopReason}.`;
  if (running) return "Running now.";
  return open ? "Stopped before it finished." : "Ended without saving a result.";
}

function Spend({ usd: spent, limits }: Pick<RunDetails, "usd" | "limits">) {
  if (spent === null) return <Stat name="Omega spend" value="Not saved" />;
  const note = `of ${usd(limits.omegaUsd)}`;
  return <Stat name="Omega spend" value={usd(spent)} note={note} share={spent / limits.omegaUsd} />;
}

function OpenIssues({ open }: Pick<RunDetails, "open">) {
  if (!open) return <Stat name="SonarQube" value="Not saved" />;
  const { before, after } = open;
  const changed = after !== null && after !== before;
  return (
    <Stat
      name="SonarQube"
      value={after ?? before}
      note={changed ? `open, was ${before}` : "open issues"}
    />
  );
}
