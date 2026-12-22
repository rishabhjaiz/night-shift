import type { Lane, RunJob, Segment } from "@debt-crew/contract";
import type { CrewEvent } from "../storage/run-log.ts";

const STRIP_PARTS = 60;

const LANES: Record<string, Lane> = {
  planner: "planner",
  tirion: "tirion",
  checks: "checks",
  reviewer: "reviewer",
  skeptic: "skeptic",
  sonar: "gate",
  ci: "gate",
};
/** These say that something begins or waits, so nobody worked in the time before them. */
const NOT_WORK = new Set(["start", "waiting", "warning"]);

/** Who worked when. An event marks the end of a piece of work, which began at the event before it. */
export function workSegments(events: CrewEvent[]): Segment[] {
  const segments: Segment[] = [];
  let from: number | null = null;
  for (const { time, agent, type, job, subject = "", message } of events) {
    const to = Date.parse(time);
    const lane = LANES[agent];
    if (lane && job && from !== null && !NOT_WORK.has(type)) {
      const refused = type === "refused" || type === "failed";
      segments.push({ lane, job, from, to, refused, subject, message });
    }
    from = to;
  }
  return segments;
}

/** For a run that ended before it saved a result: what its log says about each issue. */
export function jobsFromEvents(events: CrewEvent[]): RunJob[] {
  const jobs = new Map<string, RunJob>();
  for (const { agent, type, job: id, subject = "", message } of events) {
    if (!id) continue;
    const cut = subject.lastIndexOf(" ");
    const job = jobs.get(id) ?? {
      id,
      path: subject.slice(0, cut),
      rule: subject.slice(cut + 1),
      severity: "",
      issues: [],
      outcome: null,
      why: "",
      tries: 0,
      pr: null,
    };
    if (agent === "tirion" && type === "start") job.tries++;
    if (type === "plan") job.why = message.replace(/^picked: /, "");
    if (type === "needs-you" || type === "fixed") {
      job.outcome = type;
      job.why ||= message;
    }
    jobs.set(id, job);
  }
  return [...jobs.values()];
}

/** The run as a few colors, for the list of runs. */
export function colorStrip(segments: Segment[], from: number, to: number): (Lane | null)[] {
  const size = Math.max(1, to - from) / STRIP_PARTS;
  return Array.from({ length: STRIP_PARTS }, (_, i) => {
    const start = from + i * size;
    let best: Lane | null = null;
    let most = 0;
    for (const segment of segments) {
      const time = Math.min(segment.to, start + size) - Math.max(segment.from, start);
      if (time > most) [best, most] = [segment.lane, time];
    }
    return best;
  });
}
