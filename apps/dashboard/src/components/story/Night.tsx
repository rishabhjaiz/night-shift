import type { Run, RunJob } from "@nocturnal-workers/contract";
import { useState } from "react";
import { clock, count } from "../../lib/format.ts";
import { shortRule } from "../../lib/issues.ts";
import { hasPr, isLeftAlone } from "../../lib/paper.ts";
import { type Chapter, tellBreak, tellNight, titleOf } from "../../lib/story.ts";
import { IssueChapter } from "./IssueChapter.tsx";
import styles from "./Night.module.css";

/** What happened, in the order it happened: one entry for each issue. */
export function Night({ run }: Readonly<{ run: Run }>) {
  const running = run.summary.endedAt === null;
  const parts = tellNight(run.details);
  const leftOut = (test: (job: RunJob) => boolean) =>
    parts.flatMap((part) => (part.kind === "issue" && test(part.job) ? [part.job] : []));
  const skipped = leftOut(hasPr);
  const leftAlone = leftOut(isLeftAlone);
  const night = parts.filter(
    (part) => part.kind !== "issue" || !(hasPr(part.job) || isLeftAlone(part.job)),
  );
  /** Undefined until someone opens or closes an entry. */
  const [chosen, setChosen] = useState<string | null>();
  const tried = night.filter(
    (part): part is Chapter => part.kind === "issue" && part.job.tries > 0,
  );
  // Live, the newest is what matters. Later, the story starts at its beginning.
  const first = (running ? tried.at(-1) : tried[0])?.job.id ?? null;
  const open = chosen === undefined ? first : chosen;

  if (parts.length === 0) {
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
      <LeftOut
        title="Already has a pull request"
        about="Pull requests of an earlier night are still open for these. Merge or close them."
        jobs={skipped}
      />
      <LeftOut
        title="Left alone as before"
        about="The Planner decided this in an earlier night, and the code is still the same. If you agree, accept the issue or mark it as a false positive in SonarQube."
        jobs={leftAlone}
      />
    </ol>
  );
}

type LeftOutProps = Readonly<{ title: string; about: string; jobs: RunJob[] }>;

/** Jobs that nobody worked on tonight. */
function LeftOut({ title, about, jobs }: LeftOutProps) {
  if (jobs.length === 0) return null;
  return (
    <li data-kind="skipped">
      <details>
        <summary>{`${title}: ${count(jobs.length, "batch", "batches")} left out`}</summary>
        <p>{about}</p>
        <ul>
          {jobs.map((job) => (
            <li key={job.id}>
              {titleOf(job.paths)}, {shortRule(job.rule)}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}
