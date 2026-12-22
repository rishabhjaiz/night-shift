import type { IssuesAnswer, OpenIssues, OpenJob } from "@debt-crew/contract";
import { useEffect } from "react";
import { Stat } from "../components/header/Stat.tsx";
import { Card } from "../components/ui/Card.tsx";
import { LinkButton, LinkRow } from "../components/ui/LinkButton.tsx";
import { capitalize, clock, count } from "../lib/format.ts";
import { bySeverity, commonRules, shortRule, splitPath } from "../lib/issues.ts";
import { isWebAddress, sonarIssue } from "../lib/links.ts";
import { stateOf } from "../lib/outcomes.ts";
import { address } from "../lib/route.ts";
import styles from "./IssuesPage.module.css";
import page from "./Page.module.css";

const MOST_RULES = 10;

/** What SonarQube still finds: all of it, or the one that was picked in the sidebar. */
export function IssuesPage({
  answer,
  item,
}: Readonly<{ answer: IssuesAnswer | null; item: string | null }>) {
  useEffect(() => {
    if (item !== null) void scrollTo(0, 0);
  }, [item]);

  if (!answer) return <p className={page.empty}>Asking SonarQube…</p>;
  const { list, problem } = answer;
  if (!list) return <p className={page.empty}>The issues could not be loaded. {problem}</p>;
  const job = list.jobs.find(({ id }) => id === item);
  return (
    <main className={page.main}>
      {job ? <OneJob job={job} project={list.project} /> : <Overview list={list} item={item} />}
      {problem && (
        <p className={page.problem} role="status">
          {`${problem}. This is the list from ${clock(list.readAt)}.`}
        </p>
      )}
    </main>
  );
}

function Overview({ list, item }: Readonly<{ list: OpenIssues; item: string | null }>) {
  const { project, total, skipped, readAt, jobs } = list;
  const left = skipped > 0 ? `, ${skipped} left out by skip_paths` : "";
  return (
    <>
      <h1 className={page.title}>{count(total, "open issue")}</h1>
      <p className={page.about}>
        {`${project}, read from SonarQube at ${clock(readAt)}. These match tonight.yml, in ${count(jobs.length, "job")}${left}.`}
      </p>
      {item !== null && (
        <p className={page.problem}>That issue is not open anymore. It may be fixed.</p>
      )}
      <dl className={styles.stats}>
        {bySeverity(jobs).map(({ severity, issues, jobs: found }) => (
          <Stat
            key={severity}
            name={capitalize(severity.toLowerCase())}
            value={issues}
            note={`in ${count(found.length, "job")}`}
          />
        ))}
      </dl>
      {jobs.length > 0 && (
        <Card>
          <h2>Most common</h2>
          <ol className={styles.rows}>
            {commonRules(jobs, MOST_RULES).map(({ rule, issues, example }) => (
              <li key={rule}>
                <b>{issues}</b>
                <span>{example}</span>
                <span className={styles.soft}>{shortRule(rule)}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </>
  );
}

function OneJob({ job, project }: Readonly<{ job: OpenJob; project: string }>) {
  const { path, rule, severity, issues, last } = job;
  const { folder, file } = splitPath(path);
  const [first] = issues;
  const pr = last?.pr && isWebAddress(last.pr.url) ? last.pr : null;
  return (
    <>
      <h1 className={page.title}>{file}</h1>
      <p className={page.about}>
        {`${folder ? `${folder}, ` : ""}${shortRule(rule)}, ${severity.toLowerCase()}`}
      </p>
      <LinkRow>
        {first && <LinkButton href={sonarIssue(project, first.key)}>Open in SonarQube</LinkButton>}
        {pr && <LinkButton href={pr.url}>Open pull request {pr.number}</LinkButton>}
        {last && <LinkButton href={address("runs", last.run)}>Show the run</LinkButton>}
      </LinkRow>
      <p className={styles.last}>
        {last
          ? `The crew worked on this. Result: ${stateOf(last.outcome, last.running)[0].toLowerCase()}.`
          : "The crew has not worked on this yet."}
      </p>
      <Card>
        <h2>{count(issues.length, "issue")}</h2>
        <ol className={styles.rows}>
          {issues.map(({ key, line, message }) => (
            <li key={key}>
              <span className={styles.soft}>{line === null ? "File" : `Line ${line}`}</span>
              <span>{message}</span>
              <a href={sonarIssue(project, key)} target="_blank" rel="noreferrer">
                Open
              </a>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
