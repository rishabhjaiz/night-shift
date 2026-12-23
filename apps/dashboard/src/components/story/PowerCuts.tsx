import type { Run } from "@nocturnal-workers/contract";
import { count, duration, exactClock } from "../../lib/format.ts";
import { powerCuts } from "../../lib/story.ts";
import { Card } from "../ui/Card.tsx";
import styles from "./PowerCuts.module.css";

/** When the crew was killed or lost power, and when it was back. Nothing for a night without that. */
export function PowerCuts({ run }: Readonly<{ run: Run }>) {
  const cuts = powerCuts(run);
  if (cuts.length === 0) return null;
  const back = cuts.filter(({ until }) => until !== null).length;
  return (
    <Card title="Plug pulled">
      <p className={styles.about}>
        {`The crew was killed or lost power ${cuts.length === 1 ? "once" : count(cuts.length, "time")}.`}
        {back > 0 && " Started again, it went on from the last step it had saved."}
      </p>
      <div className={styles.scroll}>
        <table className={styles.cuts}>
          <thead>
            <tr>
              <th scope="col">Last sign of life</th>
              <th scope="col">Back at work</th>
              <th scope="col">Gone for at most</th>
              <th scope="col">Went on with</th>
            </tr>
          </thead>
          <tbody>
            {cuts.map(({ from, until, next }) => (
              <tr key={from}>
                <td>{exactClock(from)}</td>
                <td>{until === null ? <strong>Not yet</strong> : exactClock(until)}</td>
                <td>{until === null ? "–" : duration(until - from)}</td>
                <td>{next ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {back < cuts.length && (
        <p className={styles.about}>
          To go on where it stopped, run <code>npm run resume</code>
        </p>
      )}
    </Card>
  );
}
