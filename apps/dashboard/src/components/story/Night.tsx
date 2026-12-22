import type { Run } from "@nocturnal-workers/contract";
import { useState } from "react";
import { clock } from "../../lib/format.ts";
import { type Chapter, tellBreak, tellNight } from "../../lib/story.ts";
import { IssueChapter } from "./IssueChapter.tsx";
import styles from "./Night.module.css";

/** What happened, in the order it happened: one entry for each issue. */
export function Night({ run }: Readonly<{ run: Run }>) {
  const running = run.summary.endedAt === null;
  const night = tellNight(run.details);
  /** Undefined until someone opens or closes an entry. */
  const [chosen, setChosen] = useState<string | null>();
  const tried = night.filter(
    (part): part is Chapter => part.kind === "issue" && part.job.tries > 0,
  );
  // Live, the newest is what matters. Later, the story starts at its beginning.
  const first = (running ? tried.at(-1) : tried[0])?.job.id ?? null;
  const open = chosen === undefined ? first : chosen;

  if (night.length === 0) {
    return <p className={styles.none}>The Planner has not picked an issue yet.</p>;
  }
  return (
    <ol className={styles.night}>
      {night.map((part) => (
        <li key={part.kind === "issue" ? part.job.id : part.at} data-kind={part.kind}>
          <time>{Number.isFinite(part.at) && clock(part.at)}</time>
          {part.kind === "break" ? (
            <p className={styles.break}>{tellBreak(part)}</p>
          ) : (
            <IssueChapter
              run={run}
              chapter={part}
              isOpen={part.job.id === open}
              onToggle={() => setChosen(part.job.id === open ? null : part.job.id)}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
