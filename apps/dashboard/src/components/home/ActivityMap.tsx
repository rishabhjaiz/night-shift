import type { Segment } from "@nocturnal-workers/contract";
import { clock } from "../../lib/format.ts";
import { activity } from "../../lib/overview.ts";
import { Card } from "../ui/Card.tsx";
import styles from "./ActivityMap.module.css";

const PIECES = 9;

type Props = Readonly<{ segments: Segment[]; start: number; end: number }>;

/** Who was busy when. The darker, the more of that time. */
export function ActivityMap({ segments, start, end }: Props) {
  return (
    <Card title="Who worked when">
      <table className={styles.map}>
        <tbody>
          {activity(segments, start, end, PIECES).map(({ lane, name, slots }) => (
            <tr key={lane}>
              <th scope="row">{name}</th>
              {slots.map(({ from, to, busy }) => {
                const share = `${Math.round(busy * 100)}%`;
                return (
                  <td key={from} title={`${name}, ${clock(from)} to ${clock(to)}: busy ${share}`}>
                    {/* Even a few seconds of work have to be seen. */}
                    <i style={{ opacity: busy > 0 ? 0.22 + busy * 0.78 : 0 }} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.times}>
        <span>{clock(start)}</span>
        <span>{clock(end)}</span>
      </p>
    </Card>
  );
}
