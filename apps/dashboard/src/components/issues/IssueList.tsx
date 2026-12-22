import type { Run, RunJob } from "@debt-crew/contract";
import { count } from "../../lib/format.ts";
import { stateOf } from "../../lib/outcomes.ts";
import { Card } from "../ui/Card.tsx";
import styles from "./IssueList.module.css";
import { IssueStory } from "./IssueStory.tsx";

type Props = Readonly<{
  run: Run;
  open: string | null;
  onOpen: (job: string | null) => void;
}>;

export function IssueList({ run, open, onOpen }: Props) {
  const { jobs } = run.details;
  // What the crew worked on comes first, the newest on top.
  const worked = jobs.filter((job) => job.tries > 0).reverse();
  const setAside = jobs.filter((job) => job.tries === 0);
  return (
    <Card>
      <h2>Issues</h2>
      {jobs.length === 0 && <p className={styles.none}>The Planner has not picked an issue yet.</p>}
      <ul className={styles.list}>
        {[...worked, ...setAside].map((job) => {
          const isOpen = job.id === open;
          return (
            <li key={job.id}>
              <IssueRow
                job={job}
                running={run.summary.endedAt === null}
                isOpen={isOpen}
                onToggle={() => onOpen(isOpen ? null : job.id)}
              />
              {isOpen && <IssueStory run={run} job={job} />}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

type RowProps = Readonly<{
  job: RunJob;
  running: boolean;
  isOpen: boolean;
  onToggle: () => void;
}>;

function IssueRow({ job, running, isOpen, onToggle }: RowProps) {
  const [state, tone] = stateOf(job.outcome, running);
  const facts = [
    job.rule.slice(job.rule.indexOf(":") + 1),
    job.severity.toLowerCase(),
    job.tries > 0 ? count(job.tries, "try", "tries") : "",
  ];
  return (
    <button type="button" className={styles.row} aria-expanded={isOpen} onClick={onToggle}>
      <span>
        <b>{job.path}</b> <span className={styles.facts}>{facts.filter(Boolean).join(", ")}</span>
      </span>
      <span className={styles.state} data-tone={tone}>
        {state}
      </span>
    </button>
  );
}
