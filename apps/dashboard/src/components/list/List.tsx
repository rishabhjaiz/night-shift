import type { ReactNode } from "react";
import type { Tone } from "../../lib/outcomes.ts";
import styles from "./List.module.css";

type GroupProps = Readonly<{ title: string; count?: number; children: ReactNode }>;

/** Rows from side to side below a quiet heading. */
export function ListGroup({ title, count, children }: GroupProps) {
  return (
    <section>
      <h2 className={styles.heading}>
        {title} {count !== undefined && <span>{count}</span>}
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

type RowProps = Readonly<{
  href: string;
  title: string;
  about: string;
  state?: string;
  tone?: Tone;
  end?: string;
}>;

/** One thing to open. */
export function ListRow({ href, title, about, state, tone, end }: RowProps) {
  return (
    <li>
      <a className={styles.row} href={href}>
        <span className={styles.title}>{title}</span>
        {state && (
          <span className={styles.state} data-tone={tone}>
            {state}
          </span>
        )}
        <span className={styles.about}>{about}</span>
        {end !== undefined && <span className={styles.end}>{end}</span>}
      </a>
    </li>
  );
}
