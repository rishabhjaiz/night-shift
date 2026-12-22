import { useMemo, useSyncExternalStore } from "react";
import { type Route, readRoute } from "../lib/route.ts";

function listen(onChange: () => void): () => void {
  addEventListener("hashchange", onChange);
  return () => removeEventListener("hashchange", onChange);
}

/** The tab and the item in the address, so that a reload and the back button work. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(listen, () => location.hash);
  return useMemo(() => readRoute(hash), [hash]);
}
