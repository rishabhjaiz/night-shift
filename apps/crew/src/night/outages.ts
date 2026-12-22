import { TirionUnavailable } from "../integrations/tirion.ts";

const MINUTE = 60_000;

export interface Pauses {
  /** Between tries when a service is down. Together about 3 hours. */
  outage: number[];
  error: number[];
}

export const PAUSES: Pauses = {
  outage: [1, 5, 15, 30, 30, 30, 30, 30].map((minutes) => minutes * MINUTE),
  error: [MINUTE, 5 * MINUTE],
};

/** Whether a service was down, so that waiting helps. Anything else gets fewer tries. */
export function isOutage(message: string): boolean {
  return (
    message.includes(TirionUnavailable.name) ||
    /could not (?:be reached|work)|fetch failed|answered (?:5\d\d|429)|rate limit/i.test(message)
  );
}
