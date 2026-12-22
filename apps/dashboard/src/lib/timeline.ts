import type { Lane, Segment } from "@debt-crew/contract";
import { LANES } from "./agents.ts";

const MINUTE = 60_000;
const TICK_STEPS = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 240].map((m) => m * MINUTE);
/** Closer to the edge than this, a time would be cut off. */
const EDGE = 28;

/** Turns a time into a place from left to right. Times outside the run stay on its edge. */
export function timeScale(start: number, end: number, width: number): (time: number) => number {
  const length = Math.max(1000, end - start);
  return (time) => (Math.min(Math.max(time - start, 0), length) / length) * width;
}

export interface Ticks {
  step: number;
  times: number[];
}

/** Round times for the axis: as many as there is room for. */
export function ticks(start: number, end: number, width: number): Ticks {
  const most = width < 560 ? 4 : 8;
  const step = TICK_STEPS.find((size) => (end - start) / size <= most) ?? 240 * MINUTE;
  const place = timeScale(start, end, width);
  const times: number[] = [];
  for (let time = Math.ceil(start / step) * step; time <= end; time += step) {
    const x = place(time);
    if (x > EDGE && x < width - EDGE) times.push(time);
  }
  return { step, times };
}

/** How long each agent worked. Only those who did. */
export function timeByLane(segments: Segment[]): { lane: Lane; ms: number }[] {
  return LANES.map((lane) => ({
    lane,
    ms: segments
      .filter((segment) => segment.lane === lane)
      .reduce((sum, { from, to }) => sum + to - from, 0),
  })).filter(({ ms }) => ms > 0);
}

/** Neighbours with the same color as one piece, with its share of the width. */
export function stripPieces(strip: (Lane | null)[]): { lane: Lane | null; parts: number }[] {
  const pieces: { lane: Lane | null; parts: number }[] = [];
  for (const lane of strip) {
    const last = pieces.at(-1);
    if (last?.lane === lane) last.parts++;
    else pieces.push({ lane, parts: 1 });
  }
  return pieces;
}
