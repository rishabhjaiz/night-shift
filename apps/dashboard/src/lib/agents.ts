import type { Lane, Segment } from "@debt-crew/contract";
import { capitalize, shorten } from "./format.ts";

export const LANE_NAMES: Record<Lane, string> = {
  planner: "Planner",
  tirion: "Tirion",
  checks: "Checks",
  reviewer: "Reviewer",
  skeptic: "Skeptic",
  gate: "SonarQube",
};

export const LANES = Object.keys(LANE_NAMES) as Lane[];

export const laneColor = (lane: Lane): string => `var(--${lane})`;

/** The log's wording, without what stands beside it already. */
export function whatHappened({ lane, message, refused }: Segment): string {
  if (lane === "planner") return "Picked this issue and wrote the task for Tirion";
  return shorten(capitalize(message.replace(/ in \d{1,6}s$/, "")), refused ? 120 : 190);
}
