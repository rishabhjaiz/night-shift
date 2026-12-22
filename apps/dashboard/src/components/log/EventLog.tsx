import type { RunEvent } from "@debt-crew/contract";
import { clock } from "../../lib/format.ts";
import styles from "./EventLog.module.css";

/** Every step the crew wrote down, the newest first. */
export function EventLog({ events }: Readonly<{ events: RunEvent[] }>) {
  return (
    <section className={styles.log}>
      <details>
        <summary>Full log</summary>
        <ol>
          {events
            .map(({ time, agent, subject, message }, place) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: two events can be the same but for their place.
              <li key={place}>
                <time>{clock(time)}</time>
                {agent}
                <span>{subject ? `${subject}: ${message}` : message}</span>
              </li>
            ))
            .reverse()}
        </ol>
      </details>
    </section>
  );
}
