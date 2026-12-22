import type { ReactNode } from "react";
import { address, TAB_NAMES, TABS, type Tab } from "../../lib/route.ts";
import styles from "./Sidebar.module.css";

export interface MenuItem {
  item: string;
  label: string;
}

type Props = Readonly<{
  tab: Tab;
  /** The same list as one menu, for phones. */
  menu: MenuItem[];
  current: string | null;
  children: ReactNode;
}>;

/** The three tabs, and below them the list that belongs to the chosen one. */
export function Sidebar({ tab, menu, current, children }: Props) {
  return (
    <aside className={styles.side}>
      <div className={styles.brand}>Debt Crew</div>
      <nav className={styles.tabs} aria-label="Pages">
        {TAB_NAMES.map((name) => (
          <a
            key={name}
            className={styles.tab}
            href={address(name)}
            aria-current={name === tab ? "page" : undefined}
          >
            {TABS[name]}
          </a>
        ))}
      </nav>
      {menu.length > 0 && (
        <select
          className={styles.menu}
          aria-label={TABS[tab]}
          value={current ?? ""}
          onChange={({ target }) => {
            location.hash = target.value ? address(tab, target.value) : address(tab);
          }}
        >
          {tab === "issues" && <option value="">All issues</option>}
          {menu.map(({ item, label }) => (
            <option key={item} value={item}>
              {label}
            </option>
          ))}
        </select>
      )}
      <nav className={styles.list} aria-label={TABS[tab]}>
        {children}
      </nav>
    </aside>
  );
}
