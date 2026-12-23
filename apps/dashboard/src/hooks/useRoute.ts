import { useMemo, useSyncExternalStore } from "react";
import { type Route, readPaper, readRoute } from "../lib/route.ts";

function listen(onChange: () => void): () => void {
  addEventListener("hashchange", onChange);
  return () => removeEventListener("hashchange", onChange);
}

const useHash = (): string => useSyncExternalStore(listen, () => location.hash);

/** The newspaper in the address, if it is one. */
export function usePaper(): ReturnType<typeof readPaper> {
  const hash = useHash();
  return useMemo(() => readPaper(hash), [hash]);
}

/** The tab and the item in the address, so that a reload and the back button work. */
export function useRoute(): Route {
  const hash = useHash();
  return useMemo(() => readRoute(hash), [hash]);
}
