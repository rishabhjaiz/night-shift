import type { ReactNode } from "react";
import styles from "./LinkButton.module.css";

type Props = Readonly<{ href: string; children: ReactNode }>;

/** Several of them stand in one row. The first one is the way to go. */
export function LinkRow({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={styles.row}>{children}</div>;
}

export function LinkButton({ href, children }: Props) {
  // Our own addresses start with "#" and stay in this page.
  const outside = href.startsWith("#") ? {} : { target: "_blank", rel: "noreferrer" };
  return (
    <a className={styles.button} href={href} {...outside}>
      {children}
    </a>
  );
}
