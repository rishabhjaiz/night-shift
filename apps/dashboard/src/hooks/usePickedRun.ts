import { useSyncExternalStore } from "react";

function listen(onChange: () => void): () => void {
  addEventListener("hashchange", onChange);
  return () => removeEventListener("hashchange", onChange);
}

function readHash(): string | null {
  try {
    return decodeURIComponent(location.hash.slice(1)) || null;
  } catch {
    return null;
  }
}

export const runAddress = (name: string): string => `#${encodeURIComponent(name)}`;

/** The run in the address. Null means the one this page was started for. */
export const usePickedRun = (): string | null => useSyncExternalStore(listen, readHash);
