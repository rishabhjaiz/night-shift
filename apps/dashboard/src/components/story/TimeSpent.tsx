import type { Segment } from "@nocturnal-workers/contract";
import { duration } from "../../lib/format.ts";
import { timeShares } from "../../lib/story.ts";
import styles from "./TimeSpent.module.css";

/** One bar for all the work of the night, and what it was spent on. */
export function TimeSpent({ segments }: Readonly<{ segments: Segment[] }>) {
  const shares = timeShares(segments);
  if (shares.length === 0) return null;
  return (
    <section className={styles.spent}>
      <h2>Where the time went</h2>
      <div className={styles.bar} aria-hidden="true">
        {shares.map(({ name, ms }) => (
          <i key={name} data-work={name} style={{ flexGrow: ms }} />
        ))}
      </div>
      <dl>
        {shares.map(({ name, ms }) => (
          <div key={name}>
            <dt>
              <i data-work={name} /> {name}
            </dt>
            <dd>{duration(ms)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
