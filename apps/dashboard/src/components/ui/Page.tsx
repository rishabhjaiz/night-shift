import type { ReactNode } from "react";
import { address, TABS, type Tab } from "../../lib/route.ts";
import styles from "./Page.module.css";

type Props = Readonly<{
  tab: Tab;
  /** What is open within the tab. Without it, this is the tab's own list. */
  title?: string | undefined;
  /** Stands at the right end of the bar. */
  tools?: ReactNode;
  children: ReactNode;
}>;

/** The bar that says where you are, and the content below it. */
export function Page({ tab, title, tools, children }: Props) {
  return (
    <>
      <header className={styles.bar}>
        {title === undefined ? (
          <h1>{TABS[tab]}</h1>
        ) : (
          <>
            <a href={address(tab)}>{TABS[tab]}</a>
            <span aria-hidden="true">/</span>
            <h1>{title}</h1>
          </>
        )}
        {tools && <div className={styles.tools}>{tools}</div>}
      </header>
      {children}
    </>
  );
}

/** Text and details, as opposed to a list that fills the page from side to side. */
export function Body({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={styles.body}>{children}</div>;
}

export function Note({ children }: Readonly<{ children: ReactNode }>) {
  return <p className={styles.note}>{children}</p>;
}

/** Something is wrong or out of date. */
export function Problem({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <p className={styles.problem} role="status">
      {children}
    </p>
  );
}
