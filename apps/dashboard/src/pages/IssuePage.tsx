import type { OpenIssues } from "@debt-crew/contract";
import { useEffect } from "react";
import { LinkButton, LinkRow } from "../components/ui/LinkButton.tsx";
import { Body, Note, Page } from "../components/ui/Page.tsx";
import { capitalize } from "../lib/format.ts";
import { problemOf, shortRule, splitPath } from "../lib/issues.ts";
import { isWebAddress, sonarIssue } from "../lib/links.ts";
import { stateOf } from "../lib/outcomes.ts";
import { address } from "../lib/route.ts";
import styles from "./IssuePage.module.css";

/** One rule in one file, with every place it was found. */
export function IssuePage({ list, id }: Readonly<{ list: OpenIssues; id: string }>) {
  useEffect(() => {
    void scrollTo(0, 0);
  }, []);
  const job = list.jobs.find((one) => one.id === id);
  if (!job) {
    return (
      <Page tab="issues" title="Closed issue">
        <Note>This issue is not open anymore. It may be fixed.</Note>
      </Page>
    );
  }
  const { path, rule, severity, issues, last } = job;
  const [first] = issues;
  const pr = last?.pr && isWebAddress(last.pr.url) ? last.pr : null;
  return (
    <Page tab="issues" title={splitPath(path).file}>
      <Body>
        <h2 className={styles.problem}>{problemOf(job)}</h2>
        <LinkRow>
          {first && (
            <LinkButton href={sonarIssue(list.project, first.key)}>Open in SonarQube</LinkButton>
          )}
          {pr && <LinkButton href={pr.url}>Open pull request {pr.number}</LinkButton>}
          {last && <LinkButton href={address("runs", last.run)}>Show the run</LinkButton>}
        </LinkRow>
        <dl className={styles.facts}>
          <dt>File</dt>
          <dd>{path}</dd>
          <dt>Severity</dt>
          <dd>{capitalize(severity.toLowerCase())}</dd>
          <dt>Rule</dt>
          <dd>{shortRule(rule)}</dd>
          <dt>Debt Crew</dt>
          <dd>{last ? stateOf(last.outcome, last.running)[0] : "Not tried yet"}</dd>
          <dt>{issues.length === 1 ? "Place" : "Places"}</dt>
          <dd>
            {issues.map(({ key, line, message }) => (
              <p key={key}>
                <a href={sonarIssue(list.project, key)} target="_blank" rel="noreferrer">
                  {line === null ? "Whole file" : `Line ${line}`}
                </a>{" "}
                {message !== first?.message && message}
              </p>
            ))}
          </dd>
        </dl>
      </Body>
    </Page>
  );
}
