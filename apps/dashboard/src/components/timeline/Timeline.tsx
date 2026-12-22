import type { RunDetails, RunJob, Segment } from "@debt-crew/contract";
import { useState } from "react";
import { useWidth } from "../../hooks/useWidth.ts";
import { LANE_NAMES, whatHappened } from "../../lib/agents.ts";
import { clock, clockWithSeconds, duration } from "../../lib/format.ts";
import { splitPath } from "../../lib/issues.ts";
import { ticks, timeByLane, timeScale } from "../../lib/timeline.ts";
import styles from "./Timeline.module.css";

type Props = Readonly<{
  segments: Segment[];
  restarts: RunDetails["restarts"];
  start: number;
  end: number;
  openJob: RunJob | null;
  onOpen: (job: string) => void;
}>;

/** From this width on, the word fits into the gap. */
const STOPPED_FITS = 64;
const MINUTE = 60_000;

const keyOf = ({ from, lane, job }: Segment): string => `${from} ${lane} ${job}`;

/**
 * Who worked when: one row for each agent, so that every handover is a step down. The open issue is
 * blue. The list below tells the same steps as text.
 */
export function Timeline({ segments, restarts, start, end, openJob, onOpen }: Props) {
  const [box, width] = useWidth<HTMLDivElement>();
  const [pointed, setPointed] = useState<Segment | null>(null);
  const place = timeScale(start, end, width);
  const { step, times } = ticks(start, end, width);
  const label = step < MINUTE ? clockWithSeconds : clock;

  return (
    <section className={styles.timeline} aria-label="Who worked when">
      <div className={styles.names}>
        {timeByLane(segments).map(({ lane, ms }) => (
          <div key={lane}>
            {LANE_NAMES[lane]} <span>{duration(ms)}</span>
          </div>
        ))}
      </div>
      <div className={styles.night} ref={box}>
        {times.map((time) => (
          <i key={time} className={styles.tick} style={{ left: place(time) }} />
        ))}
        {restarts.map(({ lastSeen, at }) => {
          const left = place(Date.parse(lastSeen));
          const size = Math.max(3, place(Date.parse(at)) - left);
          return (
            <div key={at} className={styles.stopped} style={{ left, width: size }}>
              {size > STOPPED_FITS && "Stopped"}
            </div>
          );
        })}
        {timeByLane(segments).map(({ lane }) => (
          <div key={lane} className={styles.lane}>
            {segments
              .filter((segment) => segment.lane === lane)
              .map((segment) => (
                <button
                  key={keyOf(segment)}
                  type="button"
                  // The list of issues is the way through with the keyboard.
                  tabIndex={-1}
                  style={{
                    left: place(segment.from),
                    width: Math.max(3, place(segment.to) - place(segment.from) - 1),
                  }}
                  data-open={segment.job === openJob?.id}
                  data-refused={segment.refused}
                  aria-label={`${LANE_NAMES[lane]}, ${clock(segment.from)}, ${segment.subject}`}
                  onPointerEnter={() => setPointed(segment)}
                  onPointerLeave={() => setPointed(null)}
                  onClick={() => onOpen(segment.job)}
                />
              ))}
          </div>
        ))}
        <div className={styles.axis}>
          {times.map((time) => (
            <span key={time} style={{ left: place(time) }}>
              {label(time)}
            </span>
          ))}
        </div>
      </div>
      <p className={styles.caption}>
        {pointed ? <Pointed segment={pointed} /> : <Key segments={segments} openJob={openJob} />}
      </p>
    </section>
  );
}

function Pointed({ segment }: Readonly<{ segment: Segment }>) {
  const { lane, from, to, subject } = segment;
  return (
    <>
      <b>{`${LANE_NAMES[lane]}, ${clock(from)}, ${duration(to - from)}`}</b>
      {` ${subject}: ${whatHappened(segment)}`}
    </>
  );
}

function Key({ segments, openJob }: Readonly<{ segments: Segment[]; openJob: RunJob | null }>) {
  return (
    <>
      {openJob && (
        <span>
          <i className={styles.open} /> {splitPath(openJob.path).file}
        </span>
      )}
      <span>
        <i /> {openJob ? "Other issues" : "At work"}
      </span>
      {segments.some(({ refused }) => refused) && (
        <span>
          <i className={styles.refused} /> Sent back
        </span>
      )}
    </>
  );
}
