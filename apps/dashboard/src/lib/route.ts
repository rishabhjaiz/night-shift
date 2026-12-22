export const TABS = {
  home: "Dashboard",
  issues: "Issues",
  runs: "Runs",
  brief: "Morning brief",
} as const;
export type Tab = keyof typeof TABS;

export interface Route {
  tab: Tab;
  /** A rule or a run. Null means the page's own choice. */
  item: string | null;
}

export const TAB_NAMES = Object.keys(TABS) as Tab[];

/** `#runs/2026-12-22T19-00-00-000Z` and the like. */
export function readRoute(hash: string): Route {
  const [name, ...rest] = hash.replace(/^#/, "").split("/");
  const tab = TAB_NAMES.find((known) => known === name) ?? "home";
  try {
    return { tab, item: decodeURIComponent(rest.join("/")) || null };
  } catch {
    return { tab, item: null };
  }
}

export const address = (tab: Tab, item?: string): string =>
  item === undefined ? `#${tab}` : `#${tab}/${encodeURIComponent(item)}`;
