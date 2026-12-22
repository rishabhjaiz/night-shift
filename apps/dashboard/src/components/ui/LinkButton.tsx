import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./LinkButton.module.css";

type Props = Readonly<{ href: string; main?: boolean; children: ReactNode }>;

/** Several of them stand in one row. */
export function LinkRow({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={styles.row}>{children}</div>;
}

export function LinkButton({ href, main = false, children }: Props) {
  // Our own addresses start with "#" and stay in this page.
  const inside = href.startsWith("#");
  const outside = inside ? {} : { target: "_blank", rel: "noreferrer" };
  return (
    <a className={styles.button} data-main={main} href={href} {...outside}>
      {children}
      {!inside && <ArrowUpRight size={15} />}
    </a>
  );
}

/** A round button with an arrow, for the corner of a card. */
export function Arrow({ href, label }: Readonly<{ href: string; label: string }>) {
  return (
    <a className={styles.arrow} href={href} aria-label={label}>
      <ArrowUpRight size={18} strokeWidth={1.75} />
    </a>
  );
}
