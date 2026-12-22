import type { RunDetails, RunJob, Segment } from "@debt-crew/contract";
import { useState } from "react";
import { useWidth } from "../../hooks/useWidth.ts";
import { LANE_NAMES, laneColor, whatHappened } from "../../lib/agents.ts";
import { clock, clockWithSeconds, duration } from "../../lib/format.ts";
import { ticks, timeScale } from "../../lib/timeline.ts";
import { Card } from "../ui/Card.tsx";
import { Legend } from "./Legend.tsx";
import styles from "./Timeline.module.css";

type Props = Readonly<{
  segments: Segment[];
  restarts: RunDetails["restarts"];
  start: number;
  end: number;
  openJob: RunJob | null;
  onOpen: (job: string) => void;
}>;

/** From these widths on, a name fits into its block. */
const NAME_FITS = 90;
const STOPPED_FITS = 72;
const TIP_WIDTH = 290;
const MINUTE = 60_000;

const keyOf = ({ from, lane, job }: Segment): string => `${from} ${lane} ${job}`;

/** Who worked when, as one ribbon. Each issue in the list below tells the same steps as text. */
export function Timeline({ segments, restarts, start, end, openJob, onOpen }: Props) {
  const [box, width] = useWidth<HTMLDivElement>();
  const [pointed, setPointed] = useState<Segment | null>(null);
  const place = timeScale(start, end, width);
  const { step, times } = ticks(start, end, width);
  const label = step < MINUTE ? clockWithSeconds : clock;

  return (
    <Card aria-label="Who worked when">
      <div className={styles.night} ref={box}>
        {openJob && <Bracket job={openJob} segments={segments} place={place} width={width} />}
        <div className={styles.ribbon}>
          {restarts.map(({ lastSeen, at }) => {
            const left = place(Date.parse(lastSeen));
            const size = Math.max(3, place(Date.parse(at)) - left);
            return (
              <div key={at} className={styles.stopped} style={{ left, width: size }}>
                {size > STOPPED_FITS && "Stopped"}
              </div>
            );
          })}
          {segments.map((segment) => {
            const left = place(segment.from);
            const size = Math.max(2, place(segment.to) - left);
            return (
              <button
                key={keyOf(segment)}
                type="button"
                // The list of issues is the way through with the keyboard.
                tabIndex={-1}
                className={styles.turn}
                data-lane={segment.lane}
                style={{
                  left,
                  width: size > 6 ? size - 2 : size,
                  background: laneColor(segment.lane),
                }}
                aria-label={`${LANE_NAMES[segment.lane]}, ${clock(segment.from)}, ${segment.subject}`}
                onPointerEnter={() => setPointed(segment)}
                onPointerLeave={() => setPointed(null)}
                onClick={() => onOpen(segment.job)}
              >
                {size > NAME_FITS && LANE_NAMES[segment.lane]}
              </button>
            );
          })}
        </div>
        {segments
          .filter((segment) => segment.refused)
          .map((segment) => {
            const middle = (place(segment.from) + place(segment.to)) / 2;
            const left = Math.min(middle - 2, width - 4);
            return <i key={keyOf(segment)} className={styles.refused} style={{ left }} />;
          })}
        <div className={styles.axis}>
          {times.map((time) => (
            <span key={time} style={{ left: place(time) }}>
              {label(time)}
            </span>
          ))}
        </div>
        {pointed && (
          <div
            className={styles.tip}
            style={{ left: Math.max(0, Math.min(place(pointed.from), width - TIP_WIDTH)) }}
          >
            {`${LANE_NAMES[pointed.lane]}, ${clock(pointed.from)}, ${duration(pointed.to - pointed.from)}. ${pointed.subject}: ${whatHappened(pointed)}`}
          </div>
        )}
      </div>
      <Legend segments={segments} />
    </Card>
  );
}

type BracketProps = Readonly<{
  job: RunJob;
  segments: Segment[];
  place: (time: number) => number;
  width: number;
}>;

/** Marks the part of the night that belongs to the open issue. */
function Bracket({ job, segments, place, width }: BracketProps) {
  const own = segments.filter((segment) => segment.job === job.id);
  const [first] = own;
  const last = own.at(-1);
  if (!first || !last) return null;
  const left = place(first.from);
  const size = Math.max(6, place(last.to) - left);
  // The name grows towards the side with more room, and is cut where that ends.
  const right = left + size;
  const name =
    width - left > right
      ? { left, maxWidth: width - left }
      : { right: width - right, maxWidth: right };
  return (
    <>
      <span className={styles.name} style={name}>
        {job.path}
      </span>
      <i className={styles.bracket} style={{ left, width: size }} />
    </>
  );
}
