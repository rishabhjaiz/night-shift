import type { Run, RunJob } from "@debt-crew/contract";
import { LANE_NAMES, laneColor, whatHappened } from "../../lib/agents.ts";
import { duration, firstSentence } from "../../lib/format.ts";
import { Dot } from "../ui/Dot.tsx";
import styles from "./IssueStory.module.css";
import { TirionNotes } from "./TirionNotes.tsx";

/** Everything about one issue: why, what happened, the change, and how Tirion got there. */
export function IssueStory({ run, job }: Readonly<{ run: Run; job: RunJob }>) {
  const own = run.details.segments.filter((segment) => segment.job === job.id);
  return (
    <div className={styles.story}>
      <p>{job.tries > 0 ? firstSentence(job.why) : job.why}</p>
      <Links job={job} project={run.details.project} />
      {own.length > 0 && (
        <>
          <h3>What happened</h3>
          <ol className={styles.steps}>
            {own.map((segment) => (
              <li key={`${segment.from} ${segment.lane}`}>
                <Dot color={laneColor(segment.lane)} />
                <b>{LANE_NAMES[segment.lane]}</b>
                <p data-refused={segment.refused}>{whatHappened(segment)}</p>
                <time>{duration(segment.to - segment.from)}</time>
              </li>
            ))}
          </ol>
        </>
      )}
      {job.tries > 0 && (
        <TirionNotes run={run.summary.name} job={job.id} number={job.tries} version={own.length} />
      )}
    </div>
  );
}

function Links({ job, project }: Readonly<{ job: RunJob; project: string }>) {
  const [issue] = job.issues;
  // The address comes from a saved file, so it is checked before anyone can click it.
  const pr = job.pr?.url.startsWith("https://") ? job.pr : null;
  if (!pr && !issue) return null;
  const sonar = `https://sonarcloud.io/project/issues?${new URLSearchParams({ id: project, open: issue ?? "" })}`;
  return (
    <div className={styles.links}>
      {pr && (
        <a href={pr.url} target="_blank" rel="noreferrer">
          Open pull request {pr.number}
        </a>
      )}
      {issue && (
        <a href={sonar} target="_blank" rel="noreferrer">
          Open in SonarQube
        </a>
      )}
    </div>
  );
}
