import type { OpenJob } from "@debt-crew/contract";
import { useDeferredValue, useState } from "react";
import { capitalize, count } from "../../lib/format.ts";
import { bySeverity, findJobs, shortRule, splitPath } from "../../lib/issues.ts";
import { stateOf } from "../../lib/outcomes.ts";
import { address } from "../../lib/route.ts";
import styles from "./Sidebar.module.css";

type Props = Readonly<{ jobs: OpenJob[] | null; current: string | null }>;

/** SonarQube's open issues, the worst first. */
export function OpenIssueList({ jobs, current }: Props) {
  const [text, setText] = useState("");
  const wanted = useDeferredValue(text);
  if (!jobs) return <p className={styles.nothing}>No issues loaded yet.</p>;
  const groups = bySeverity(findJobs(jobs, wanted));
  return (
    <>
      <input
        type="search"
        className={styles.search}
        placeholder="Find a file or rule"
        aria-label="Find a file or rule"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {groups.length === 0 && (
        <p className={styles.nothing}>
          {jobs.length === 0 ? "No open issues match your filters." : "Nothing found."}
        </p>
      )}
      {groups.map(({ severity, issues, jobs: found }) => (
        <section key={severity}>
          <h2>{`${capitalize(severity.toLowerCase())}, ${count(issues, "issue")}`}</h2>
          {found.map((job) => (
            <IssueLink key={job.id} job={job} isCurrent={job.id === current} />
          ))}
        </section>
      ))}
    </>
  );
}

function IssueLink({ job, isCurrent }: Readonly<{ job: OpenJob; isCurrent: boolean }>) {
  const { id, path, rule, issues, last } = job;
  const { file } = splitPath(path);
  return (
    <a href={address("issues", id)} title={path} aria-current={isCurrent ? "page" : undefined}>
      <b>{file}</b>
      <div className={styles.message}>{issues[0]?.message}</div>
      <div className={styles.line}>
        <span>{`${shortRule(rule)}, ${count(issues.length, "issue")}`}</span>
        {last && <span>{stateOf(last.outcome, last.running)[0]}</span>}
      </div>
    </a>
  );
}
