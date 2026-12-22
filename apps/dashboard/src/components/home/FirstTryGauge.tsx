import type { RunJob } from "@nocturnal-workers/contract";
import { countTries } from "../../lib/overview.ts";
import { Card } from "../ui/Card.tsx";
import { Note } from "../ui/Page.tsx";
import styles from "./FirstTryGauge.module.css";

const ARC = "M20 100a80 80 0 0 1 160 0";

/** How often the first change of a job passed every check. */
export function FirstTryGauge({ jobs }: Readonly<{ jobs: RunJob[] }>) {
  const { first, later, failed, total } = countTries(jobs);
  if (total === 0) {
    return (
      <Card title="Right the first time">
        <Note>No fix has gone through the checks yet.</Note>
      </Card>
    );
  }
  const part = (share: number, start = 0) => ({
    strokeDasharray: `${Math.max(0, share * 100 - 1.5)} 100`,
    strokeDashoffset: -start * 100,
  });
  return (
    <Card title="Right the first time">
      <div className={styles.gauge}>
        <svg viewBox="0 0 200 112" aria-hidden="true">
          <path d={ARC} pathLength="100" className={styles.rest} />
          <path d={ARC} pathLength="100" className={styles.first} style={part(first / total)} />
          <path
            d={ARC}
            pathLength="100"
            className={styles.later}
            style={part(later / total, first / total)}
          />
        </svg>
        <p>
          {Math.round((first / total) * 100)}%<small>of the last run's fixes</small>
        </p>
      </div>
      <dl className={styles.legend}>
        <div>
          <dt data-part="first">First try</dt>
          <dd>{first}</dd>
        </div>
        <div>
          <dt data-part="later">After a second look</dt>
          <dd>{later}</dd>
        </div>
        <div>
          <dt>Not fixed</dt>
          <dd>{failed}</dd>
        </div>
      </dl>
    </Card>
  );
}
