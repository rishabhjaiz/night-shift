import type { RunSummary } from "@nocturnal-workers/contract";
import {
  ArrowUpRight,
  CircleDot,
  LayoutDashboard,
  type LucideIcon,
  Moon,
  Newspaper,
  Workflow,
} from "lucide-react";
import type { ReactNode } from "react";
import { clock, shortDay } from "../../lib/format.ts";
import { address, TAB_NAMES, TABS, type Tab } from "../../lib/route.ts";
import { Logo } from "./Logo.tsx";
import styles from "./Shell.module.css";

const MOST_RECENT = 5;
const ICONS: Record<Tab, LucideIcon> = {
  home: LayoutDashboard,
  issues: CircleDot,
  runs: Workflow,
  brief: Newspaper,
};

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
  const [newest] = runs;
  return (
    <div className={styles.shell}>
      <nav className={styles.side} aria-label="Pages">
        <a className={styles.brand} href={address("home")}>
          <Logo size={30} />
          Nocturnal Workers
        </a>
        <h2>Main menu</h2>
        <div className={styles.pages}>
          {TAB_NAMES.map((name) => {
            const Icon = ICONS[name];
            return (
              <a
                key={name}
                href={address(name)}
                aria-current={name === tab && openRun === null ? "page" : undefined}
              >
                <Icon size={17} strokeWidth={1.75} />
                {TABS[name]}
                {name === "issues" && issues !== null && <span>{issues}</span>}
              </a>
            );
          })}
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
                <Moon size={17} strokeWidth={1.75} />
                {`${shortDay(startedAt)}, ${clock(startedAt)}`}
                {endedAt === null && <span>Live</span>}
              </a>
            ))}
          </div>
        )}
        {newest && <Crew newest={newest} />}
      </nav>
      <main className={styles.main}>{children}</main>
    </div>
  );
}

function Crew({ newest }: Readonly<{ newest: RunSummary }>) {
  const { name, startedAt, endedAt } = newest;
  const working = endedAt === null;
  return (
    <div className={styles.crew}>
      <Logo size={36} />
      <p>{working ? "The crew is at work" : "The crew is asleep"}</p>
      <small>
        {working
          ? `Since ${clock(startedAt)}`
          : `Last shift ended ${shortDay(endedAt)}, ${clock(endedAt)}`}
      </small>
      <a href={address("runs", name)}>
        {working ? "Watch it live" : "Open last run"} <ArrowUpRight size={15} />
      </a>
    </div>
  );
}
