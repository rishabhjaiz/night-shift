import type { ReactNode } from "react";
import { address, TABS, type Tab } from "../../lib/route.ts";
import styles from "./Page.module.css";

type Props = Readonly<{
  tab: Tab;
  /** What is open within the tab. Without it, this is the tab's own page. */
  title?: string | undefined;
  /** One quiet line below the title. */
  about?: string | undefined;
  /** Stands at the right end of the header. */
  tools?: ReactNode;
  children: ReactNode;
}>;

/** The header that says where you are, and the content below it. */
export function Page({ tab, title, about, tools, children }: Props) {
  return (
    <>
      <header className={styles.header}>
        <div>
          {title !== undefined && (
            <a className={styles.up} href={address(tab)}>
              {TABS[tab]}
            </a>
          )}
          <h1>{title ?? TABS[tab]}</h1>
          {about && <p>{about}</p>}
        </div>
        {tools && <div className={styles.tools}>{tools}</div>}
      </header>
      <div className={styles.body}>{children}</div>
    </>
  );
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
