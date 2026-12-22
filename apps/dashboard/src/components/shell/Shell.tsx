import type { RunSummary } from "@debt-crew/contract";
import type { ReactNode } from "react";
import { clock, shortDay } from "../../lib/format.ts";
import { address, TAB_NAMES, TABS, type Tab } from "../../lib/route.ts";
import { Icon } from "./Icon.tsx";
import styles from "./Shell.module.css";

const MOST_RECENT = 5;

type Props = Readonly<{
  tab: Tab;
  /** The run that is open, if one is. */
  openRun: string | null;
  runs: RunSummary[];
  /** Null until SonarQube has answered. */
  issues: number | null;
  children: ReactNode;
}>;

/** The sidebar with the pages, and the page beside it. */
export function Shell({ tab, openRun, runs, issues, children }: Props) {
  return (
    <div className={styles.shell}>
      <nav className={styles.side} aria-label="Pages">
        <b className={styles.brand}>Debt Crew</b>
        <div className={styles.pages}>
          {TAB_NAMES.map((name) => (
            <a
              key={name}
              href={address(name)}
              aria-current={name === tab && openRun === null ? "page" : undefined}
            >
              <Icon name={name} />
              {TABS[name]}
              {name === "issues" && issues !== null && <span>{issues}</span>}
            </a>
          ))}
        </div>
        {runs.length > 0 && (
          <div className={styles.recent}>
            <h2>Recent runs</h2>
            {runs.slice(0, MOST_RECENT).map(({ name, startedAt, endedAt }) => (
              <a
                key={name}
                href={address("runs", name)}
                aria-current={name === openRun ? "page" : undefined}
              >
                {`${shortDay(startedAt)}, ${clock(startedAt)}`}
                {endedAt === null && <span>Running</span>}
              </a>
            ))}
          </div>
        )}
      </nav>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
