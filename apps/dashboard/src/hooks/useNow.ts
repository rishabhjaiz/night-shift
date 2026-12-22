import { useEffect, useState } from "react";

/** The end of a run, or the present as long as it has none. */
export function useNow(endedAt: number | null): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (endedAt !== null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endedAt]);
  return endedAt ?? now;
}
