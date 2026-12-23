import type { Run } from "@nocturnal-workers/contract";
import type { ReactNode } from "react";
import { clock, count, firstSentence, longDate, shorten, usd } from "../../lib/format.ts";
import { sonarIssue } from "../../lib/links.ts";
import {
  bannerOf,
  hasPr,
  inPrint,
  isDone,
  isLeftAlone,
  isReady,
  issuesIn,
  mergingStoppedAt,
  needsYou,
  progressOf,
} from "../../lib/paper.ts";
import { address } from "../../lib/route.ts";
import { opening, titleOf } from "../../lib/story.ts";
import { Logo } from "../shell/Logo.tsx";
import styles from "./FrontPage.module.css";
import { NightChart } from "./NightChart.tsx";
import { PullRequest } from "./PullRequest.tsx";

type Props = Readonly<{
  run: Run;
  /** Which night this is, counted from the first one. Null when it isn't in the list. */
  number: number | null;
}>;

/** The morning after, as the front page of a newspaper. */
export function FrontPage({ run, number }: Props) {
  const { summary, details } = run;
  const { name, repo, startedAt, endedAt } = summary;
  const { jobs, brief, restarts, project } = details;
  const end = endedAt ?? startedAt;
  const wanted = jobs.filter(needsYou);
  const ready = jobs.filter(isReady);
  const done = jobs.filter(isDone);
  return (
    <article className={styles.paper}>
      <header>
        <div className={styles.masthead}>
          <Logo size={56} />
          <p className={styles.title}>The Nocturnal Times</p>
          <p className={styles.ear}>
            Night ended
            <br />
            at {clock(end)}
          </p>
        </div>
        <div className={styles.folio}>
          <span>{number === null ? "Morning edition" : `No. ${number}`}</span>
          <span>{longDate(end)}</span>
          <span>{repo}</span>
        </div>
      </header>

      <div className={styles.top}>
        <section className={styles.lead}>
          <h2>{bannerOf(run)}</h2>
          {brief && <p className={styles.deck}>{inPrint(brief.headline)}</p>}
          <NightChart
            progress={progressOf(details)}
            from={startedAt}
            to={end}
            stoppedAt={mergingStoppedAt(details)}
          />
          <p className={styles.story}>
            {opening(run).replace(/^It /, "The crew ")}
            {restarts.length > 0 &&
              ` It was switched off ${count(restarts.length, "time")} on the way, and went on where it had stopped.`}{" "}
            <a href={address("runs", name)}>Read the whole night, step by step</a>
          </p>
        </section>
        <aside className={styles.side}>
          <Figures run={run} />
          {brief && (
            <>
              <Column title="Best catch">{inPrint(brief.bestCatch)}</Column>
              <Column title="What went wrong">{inPrint(brief.wentWrong)}</Column>
            </>
          )}
        </aside>
      </div>

      {wanted.length > 0 && (
        <section className={styles.section}>
          <SectionTitle about="The crew left these for a person">Help wanted</SectionTitle>
          <ul className={styles.ads}>
            {wanted.map((job) => (
              <li key={job.id}>
                <h4>{titleOf(job.paths)}</h4>
                <p>{inPrint(shorten(job.why, 300))}</p>
                <p className={styles.reply}>
                  <PullRequest job={job} />
                  {job.issues[0] !== undefined && (
                    <a href={sonarIssue(project, job.issues[0])} target="_blank" rel="noreferrer">
                      {job.issues.length === 1
                        ? "See the issue"
                        : `See the first of ${job.issues.length} issues`}
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ready.length > 0 && (
        <section className={styles.section}>
          <SectionTitle about="Every check passed. Only your yes is missing">
            Ready to merge
          </SectionTitle>
          <ul className={styles.listing}>
            {ready.map((job) => (
              <li key={job.id}>
                <b>{titleOf(job.paths)}</b>
                <i aria-hidden="true" />
                <span className={styles.amount}>{count(job.issues.length, "issue")}</span>
                <PullRequest job={job} short />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <SectionTitle about={done.length > 0 ? count(issuesIn(done), "issue") : undefined}>
          Fixed last night
        </SectionTitle>
        {done.length === 0 && <p>Nothing was fixed.</p>}
        <ul className={styles.news}>
          {done.map((job) => (
            <li key={job.id}>
              <h4>{titleOf(job.paths)}</h4>
              <p>
                {inPrint(firstSentence(job.why))}
                {job.outcome === "merged" && " SonarQube has not confirmed it yet."}{" "}
                <PullRequest job={job} />
              </p>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

function Figures({ run }: Readonly<{ run: Run }>) {
  const { jobs, open, usd: spent, tirionRuns } = run.details;
  const rows: [string, ReactNode][] = [
    ["Issues fixed", run.summary.fixed],
    ["Ready to merge", issuesIn(jobs.filter(isReady))],
    ["Left for you", issuesIn(jobs.filter(needsYou))],
  ];
  const skipped = issuesIn(jobs.filter(hasPr));
  if (skipped > 0) rows.push(["In earlier pull requests", skipped]);
  const leftAlone = issuesIn(jobs.filter(isLeftAlone));
  if (leftAlone > 0) rows.push(["Left alone as before", leftAlone]);
  if (open) rows.push(["Open before", open.before]);
  if (open && open.after !== null) rows.push(["Open now", open.after]);
  if (tirionRuns > 0) rows.push(["Tirion's tries", tirionRuns]);
  if (spent !== null) rows.push(["Spent on Omega", usd(spent)]);
  return (
    <section>
      <h3>The figures</h3>
      <dl className={styles.figures}>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const Column = ({ title, children }: Readonly<{ title: string; children: ReactNode }>) => (
  <section>
    <h3>{title}</h3>
    <p>{children}</p>
  </section>
);

type SectionTitleProps = Readonly<{ about?: string | undefined; children: ReactNode }>;

const SectionTitle = ({ about, children }: SectionTitleProps) => (
  <div className={styles.sectionTitle}>
    <h3>{children}</h3>
    {about && <p>{about}</p>}
  </div>
);
