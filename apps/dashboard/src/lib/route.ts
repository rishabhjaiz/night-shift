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

/** The full newspaper of a run, such as `#paper/2026-12-22T19-00-00-000Z/3`. It has no sidebar. */
export function readPaper(hash: string): { name: string; page: number } | null {
  const [, name, page] = /^#paper\/([\w-]+)(?:\/(\d{1,3}))?$/.exec(hash) ?? [];
  return name === undefined ? null : { name, page: Number(page ?? 1) };
}

export const paperAddress = (name: string, page = 1): string => `#paper/${name}/${page}`;

export const address = (tab: Tab, item?: string): string =>
  item === undefined ? `#${tab}` : `#${tab}/${encodeURIComponent(item)}`;

/** Where the page finds its data: a question to the server, or a file in a saved copy. */
export function dataAddress(name: string, params: Record<string, string>, saved: boolean): string {
  if (saved)
    return `api/${[name, ...Object.values(params)].map(encodeURIComponent).join("/")}.json`;
  return `api/${name}?${new URLSearchParams(params)}`;
}
