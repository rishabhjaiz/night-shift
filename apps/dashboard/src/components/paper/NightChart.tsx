import { clock } from "../../lib/format.ts";
import type { Progress } from "../../lib/paper.ts";
import styles from "./NightChart.module.css";

type Props = Readonly<{
  progress: Progress[];
  from: number;
  to: number;
  /** When the crew stopped merging, if it did. */
  stoppedAt: number | null;
}>;

/** With fewer steps, a chart shows nothing that the headline does not say. */
const FEWEST = 3;

/** The picture on the front page: how the fixes piled up through the night. */
export function NightChart({ progress, from, to, stoppedAt }: Props) {
  const last = progress.at(-1);
  if (!last || progress.length < FEWEST || to <= from) return null;
  const top = last.fixed + last.ready;
  const x = (at: number) => Math.min(100, Math.max(0, ((at - from) / (to - from)) * 100));
  const y = (issues: number) => 100 - (issues / top) * 100;

  /** Steps, because a job counts all at once when it ends. */
  const area = (height: (point: Progress) => number) => {
    let level = 100;
    const steps = progress.map((point) => {
      const before = level;
      level = y(height(point));
      return `L${x(point.at)} ${before}L${x(point.at)} ${level}`;
    });
    return `M0 100${steps.join("")}L100 ${level}L100 100Z`;
  };

  return (
    <figure className={styles.chart}>
      <p className={styles.key}>
        {last.fixed > 0 && (
          <span>
            <b>{last.fixed}</b> fixed
          </span>
        )}
        {last.ready > 0 && (
          <span className={styles.waiting}>
            <b>{last.ready}</b> ready to merge
          </span>
        )}
      </p>
      <div className={styles.plot}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className={styles.ready} d={area(({ fixed, ready }) => fixed + ready)} />
          <path className={styles.fixed} d={area(({ fixed }) => fixed)} />
        </svg>
        {stoppedAt !== null && (
          <p
            className={x(stoppedAt) < 25 ? `${styles.stop} ${styles.early}` : styles.stop}
            style={{ left: `${x(stoppedAt)}%` }}
          >
            {clock(stoppedAt)}
            <br />
            Merging stops
          </p>
        )}
      </div>
      <div className={styles.times} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((part) => (
          <span key={part}>{clock(from + ((to - from) * part) / 4)}</span>
        ))}
      </div>
      <figcaption>Issues with a finished fix, from the start of the night to its end.</figcaption>
    </figure>
  );
}
