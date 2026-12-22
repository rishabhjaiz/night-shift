import type { ReactNode } from "react";
import styles from "./Card.module.css";

type Props = Readonly<{
  title?: string;
  /** Stands at the right end of the title. */
  action?: ReactNode;
  children: ReactNode;
}>;

/** A white surface for one thing. */
export function Card({ title, action, children }: Props) {
  return (
    <section className={styles.card}>
      {title && (
        <header className={styles.head}>
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
