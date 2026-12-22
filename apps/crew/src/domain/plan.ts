export type Plan = {
  job: string;
  action: "fix" | "leave";
  why: string;
  change: string;
  must_stay_the_same: string;
};

/** Tirion's own short note about a change. */
export interface Decision {
  changed: string;
  why: string;
  considered: string;
  unsure: string;
}
