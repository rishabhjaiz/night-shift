import type { Segment } from "@debt-crew/contract";
import { LANE_NAMES, laneColor } from "../../lib/agents.ts";
import { count, duration } from "../../lib/format.ts";
import { timeByLane } from "../../lib/timeline.ts";
import { Dot } from "../ui/Dot.tsx";
import styles from "./Legend.module.css";

export function Legend({ segments }: Readonly<{ segments: Segment[] }>) {
  const refused = segments.filter((segment) => segment.refused).length;
  return (
    <ul className={styles.legend}>
      {timeByLane(segments).map(({ lane, ms }) => (
        <li key={lane}>
          <Dot color={laneColor(lane)} /> {LANE_NAMES[lane]} <span>{duration(ms)}</span>
        </li>
      ))}
      {refused > 0 && (
        <li>
          <Dot color="var(--red)" /> Sent back <span>{count(refused, "time")}</span>
        </li>
      )}
    </ul>
  );
}
