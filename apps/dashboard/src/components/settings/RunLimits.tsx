import type { RunDetails } from "@nocturnal-workers/contract";
import { duration, usd } from "../../lib/format.ts";
import { Stat } from "../header/Stat.tsx";
import styles from "./RunLimits.module.css";

type Props = Readonly<{ details: RunDetails; time: number }>;

/** How much of each limit the run took. */
export function RunLimits({ details, time }: Props) {
  const { limits, tirionRuns, usd: spent } = details;
  return (
    <dl className={styles.limits}>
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
      {spent === null ? (
        <Stat name="Omega spend" value="Not saved" />
      ) : (
        <Stat
          name="Omega spend"
          value={usd(spent)}
          note={`of ${usd(limits.omegaUsd)}`}
          share={spent / limits.omegaUsd}
        />
      )}
    </dl>
  );
}
