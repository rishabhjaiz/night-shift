import type { Lane, Run, RunJob, Segment } from "@nocturnal-workers/contract";
import type { ReactNode } from "react";
import {
  type Hour,
  hoursOf,
  LONGEST,
  planEdition,
  reviewOf,
  rosterOf,
  type Sheet,
  scoresOf,
  teasersOf,
} from "../../lib/edition.ts";
import { capitalize, clock, count, duration, longDate, shorten, usd } from "../../lib/format.ts";
import { sonarIssue } from "../../lib/links.ts";
import {
  bannerOf,
  hasPr,
  inPrint,
  isDone,
  isReady,
  issuesIn,
  mergingStoppedAt,
  needsYou,
  progressOf,
} from "../../lib/paper.ts";
import { opening, timeShares, titleOf } from "../../lib/story.ts";
import { NightChart } from "../paper/NightChart.tsx";
import { PullRequest } from "../paper/PullRequest.tsx";
import owl from "./owl.webp";
import styles from "./pages.module.css";

const FEW_RULES = 16;

const NAMES: Record<Sheet["kind"], string> = {
  front: "Front page",
  hours: "The night, hour by hour",
  crew: "The crew",
  fixed: "Fixed last night",
  wanted: "Help wanted",
  ready: "Ready to merge",
  orders: "The orders for the night",
  back: "The final score",
};

/** `typescript:S1143` is known as S1143. */
const ruleName = (rule: string): string =>
  // A long name may break between its words.
  rule.slice(rule.indexOf(":") + 1).replace(/([a-z])([A-Z])/g, "$1\u200b$2");

/** All pages of one night, in reading order. */
export function makePages(run: Run, number: number | null, sizes: number[]): ReactNode[] {
  const plan = planEdition(run);
  const date = longDate(run.summary.endedAt ?? run.summary.startedAt);
  const page = (sheet: Sheet): ReactNode => {
    switch (sheet.kind) {
      case "front":
        return <Front run={run} plan={plan} />;
      case "hours":
        return <Hours run={run} />;
      case "crew":
        return <Crew segments={run.details.segments} />;
      case "orders":
        return <Orders settings={run.details.settings} />;
      case "back":
        return <Back run={run} />;
      case "fixed":
        return <Fixed jobs={sheet.jobs} segments={run.details.segments} />;
      case "wanted":
        return <Wanted jobs={sheet.jobs} project={run.details.project} />;
      case "ready":
        return <Ready jobs={sheet.jobs} />;
    }
  };
  return plan.map((sheet, place) => {
    const part = "parts" in sheet && sheet.parts > 1 ? `, part ${sheet.part}` : "";
    return (
      <article
        key={`${sheet.kind}${part}`}
        className={styles.page}
        data-side={place % 2 === 1 ? "left" : "right"}
      >
        {place === 0 ? (
          <Masthead run={run} number={number} date={date} />
        ) : (
          <header className={styles.running} data-side={place % 2 === 1 ? "left" : "right"}>
            <b>{place + 1}</b>
            <span>The Nocturnal Times</span>
            <span>{date}</span>
          </header>
        )}
        {place > 0 && <h2 className={styles.heading}>{`${NAMES[sheet.kind]}${part}`}</h2>}
        <div className={styles.body} style={{ "--size": sizes[place] ?? 1 }}>
          {page(sheet)}
        </div>
      </article>
    );
  });
}

type MastheadProps = Readonly<{ run: Run; number: number | null; date: string }>;

const Masthead = ({ run: { summary, details }, number, date }: MastheadProps) => (
  <header>
    <div className={styles.masthead}>
      <p>
        <b>Night edition</b>
        {clock(summary.startedAt)}
        {summary.endedAt !== null && ` to ${clock(summary.endedAt)}`}
      </p>
      <h1 className={styles.title}>The Nocturnal Times</h1>
      <p>
        <b>{details.usd === null ? details.tirionRuns : usd(details.usd)}</b>
        {details.usd === null ? "tries by Tirion" : "for Omega"}
      </p>
    </div>
    <div className={styles.folio}>
      <span>{number === null ? "Morning edition" : `No. ${number}`}</span>
      <span>{date}</span>
      <span>{summary.repo}</span>
    </div>
  </header>
);

function Front({ run, plan }: Readonly<{ run: Run; plan: Sheet[] }>) {
  const { summary, details } = run;
  const { brief, restarts, jobs } = details;
  const teasers = teasersOf(plan);
  const figures: [string, ReactNode][] = [
    ["Issues fixed", summary.fixed],
    ["Ready to merge", issuesIn(jobs.filter(isReady))],
    ["Left for you", issuesIn(jobs.filter(needsYou))],
  ];
  const skipped = issuesIn(jobs.filter(hasPr));
  if (skipped > 0) figures.push(["In earlier pull requests", skipped]);
  const inside = plan.flatMap((sheet, place) =>
    place > 0 && !("part" in sheet && sheet.part > 1) ? [{ kind: sheet.kind, place }] : [],
  );
  return (
    <>
      <h2 className={styles.banner}>{bannerOf(run)}</h2>
      {brief && <p className={styles.deck}>{inPrint(brief.headline)}</p>}
      <div className={styles.frontTop}>
        <figure className={styles.photo}>
          <img src={owl} alt="An owl with a hard hat in front of a city at night" />
          <figcaption>
            The owl of the night shift, on duty. The crew itself is software and could not be
            photographed.
          </figcaption>
        </figure>
        <dl className={styles.figures}>
          {figures.map(([name, value]) => (
            <div key={name}>
              <dd>{value}</dd>
              <dt>{name}</dt>
            </div>
          ))}
        </dl>
      </div>
      <div className={styles.frontLow}>
        <section className={styles.lead}>
          <p>
            {opening(run).replace(/^It /, "The crew ")}
            {restarts.length > 0 &&
              ` It was switched off ${count(restarts.length, "time")} on the way, and went on where it had stopped.`}
          </p>
        </section>
        {brief && (
          <>
            <section>
              <h3>What went wrong</h3>
              <p>{inPrint(brief.wentWrong)}</p>
            </section>
            <section>
              <h3>Best catch</h3>
              <p>{inPrint(brief.bestCatch)}</p>
            </section>
          </>
        )}
        {teasers.map(({ job, text, page }) => (
          <section key={job.id}>
            <h3>{titleOf(job.paths)}</h3>
            <p>
              {text} <i>{`${isDone(job) ? "Fixed" : "Left for a person"}, page\u00a0${page}.`}</i>
            </p>
          </section>
        ))}
        <section className={styles.inside}>
          <h3>Inside</h3>
          <ul>
            {inside.map(({ kind, place }) => (
              <li key={kind}>
                <span>{NAMES[kind]}</span>
                <i />
                <span>{place + 1}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

const names = (jobs: RunJob[]): string => jobs.map(({ paths }) => titleOf(paths)).join("; ");

function HourNews({ hour }: Readonly<{ hour: Hour }>) {
  const lines: [string, RunJob[]][] = [
    ["Fixed", hour.fixed],
    ["Ready to merge", hour.ready],
    ["Left for a person", hour.left],
  ];
  return (
    <li>
      <b>{clock(hour.from)}</b>
      <div>
        {lines.map(
          ([name, jobs]) =>
            jobs.length > 0 && (
              <p key={name}>
                <strong>{`${name}, ${count(issuesIn(jobs), "issue")}.`}</strong> {names(jobs)}.
              </p>
            ),
        )}
      </div>
    </li>
  );
}

function Hours({ run }: Readonly<{ run: Run }>) {
  const { startedAt, endedAt } = run.summary;
  const hours = hoursOf(run);
  return (
    <>
      <div className={styles.chart}>
        <NightChart
          progress={progressOf(run.details)}
          from={startedAt}
          to={endedAt ?? startedAt}
          stoppedAt={mergingStoppedAt(run.details)}
        />
      </div>
      {hours.length === 0 && <p>No job was finished in this night.</p>}
      <ol className={styles.hours}>
        {hours.map((hour) => (
          <HourNews key={hour.from} hour={hour} />
        ))}
      </ol>
    </>
  );
}

const CREW: Record<Lane, [string, string]> = {
  planner: ["The Planner", "Picks the next job, or leaves a false alarm alone and says why."],
  tirion: ["Tirion", "Changes the code."],
  checks: ["The checks", "Run the tests, the linter and the limits on this computer."],
  reviewer: ["The Reviewer", "Reads the change and asks if it does what was planned."],
  skeptic: ["The Skeptic", "Tries to break the change."],
  gate: ["GitHub and SonarQube", "Have the last word before anything is merged."],
};

/** The log cuts long messages, and then the last sentence has no end. */
const quoteOf = (message: string): string => {
  const words = inPrint(capitalize(message.replace(/^(?:refused|try \d+ failed): /, "")));
  const quote = shorten(words, 420);
  return /[.!?…]$/.test(quote) ? quote : `${quote}…`;
};

function Crew({ segments }: Readonly<{ segments: Segment[] }>) {
  const refusals = segments.filter(({ refused }) => refused).slice(0, 2);
  const shares = timeShares(segments);
  const all = shares.reduce((sum, { ms }) => sum + ms, 0);
  return (
    <>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Who</th>
            <th>Turns</th>
            <th>At work</th>
            <th>Sent back</th>
          </tr>
        </thead>
        <tbody>
          {rosterOf(segments).map(({ lane, times, ms, refused }) => (
            <tr key={lane}>
              <td>
                <b>{CREW[lane][0]}</b>
                <small>{CREW[lane][1]}</small>
              </td>
              <td>{times}</td>
              <td>{duration(ms)}</td>
              <td>{refused}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {all > 0 && (
        <section className={styles.shares}>
          <h3>Where the time went</h3>
          <ul>
            {shares.map(({ name, ms }) => (
              <li key={name}>
                <span>{name}</span>
                <i style={{ "--share": ms / all }} />
                <span>{duration(ms)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={styles.refusals}>
        <h3>{refusals.length > 0 ? "Sent back" : "Nothing was sent back"}</h3>
        {refusals.map(({ lane, job, from, message, subject }) => (
          <p key={`${job}-${from}`}>
            <strong>{`${clock(from)}, ${CREW[lane][0]} on ${inPrint(subject)}.`}</strong>{" "}
            {quoteOf(message)}
          </p>
        ))}
      </section>
    </>
  );
}

const byline = ({ rule, issues }: RunJob): string =>
  `Rule ${ruleName(rule)}, ${count(issues.length, "issue")}`;

function Fixed({ jobs, segments }: Readonly<{ jobs: RunJob[]; segments: Segment[] }>) {
  return (
    <ul className={styles.stories}>
      {jobs.map((job) => {
        const review = reviewOf(job, segments);
        return (
          <li key={job.id}>
            <h3>{titleOf(job.paths)}</h3>
            <p className={styles.byline}>{byline(job)}</p>
            <p>{inPrint(shorten(job.why, LONGEST))}</p>
            {review && <p>{`The Reviewer: “${review}”`}</p>}
            {job.outcome === "merged" && <p>SonarQube has not confirmed it yet.</p>}
            <p>
              <PullRequest job={job} />
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function Wanted({ jobs, project }: Readonly<{ jobs: RunJob[]; project: string }>) {
  return (
    <ul className={styles.ads}>
      {jobs.map((job) => (
        <li key={job.id}>
          <h3>{titleOf(job.paths)}</h3>
          <p>{inPrint(shorten(job.why, LONGEST))}</p>
          <p className={styles.byline}>{byline(job)}</p>
          <p>
            <PullRequest job={job} />{" "}
            {job.issues[0] !== undefined && (
              <a href={sonarIssue(project, job.issues[0])} target="_blank" rel="noreferrer">
                {job.issues.length === 1 ? "See the issue" : "See the first issue"}
              </a>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Ready({ jobs }: Readonly<{ jobs: RunJob[] }>) {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Where</th>
          <th>Rule</th>
          <th>Issues</th>
          <th>Tries</th>
          <th>Merge it</th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((job) => (
          <tr key={job.id}>
            <td>
              <b>{titleOf(job.paths)}</b>
            </td>
            <td>{ruleName(job.rule)}</td>
            <td>{job.issues.length}</td>
            <td>{job.tries}</td>
            <td>
              <PullRequest job={job} short />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Orders({ settings }: Readonly<{ settings: string }>) {
  return (
    <>
      <p>This is the file the crew was started with. It says what to work on and when to stop.</p>
      <pre className={styles.orders}>{settings}</pre>
    </>
  );
}

function Back({ run }: Readonly<{ run: Run }>) {
  const { jobs, open, usd: spent, tirionRuns, limits, stopReason } = run.details;
  const { name, startedAt, endedAt } = run.summary;
  const scores = scoresOf(jobs);
  return (
    <>
      {open && (
        <section className={styles.count}>
          <p>
            <b>{open.after ?? open.before}</b> open issues in SonarQube
          </p>
          {open.after !== null && (
            <p>{`There were ${open.before} when the night began. The crew closed ${count(run.summary.fixed, "issue")}${jobs.some(isReady) ? ", and more will go when you merge what is ready" : ""}.`}</p>
          )}
        </section>
      )}
      {scores.length > 0 && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Issues by rule</th>
              <th>Fixed</th>
              <th>Ready</th>
              <th>Left</th>
            </tr>
          </thead>
          <tbody>
            {scores.slice(0, FEW_RULES).map(({ rule, fixed, ready, left }) => (
              <tr key={rule}>
                <td>
                  <b>{ruleName(rule)}</b>
                </td>
                <td>{fixed || "–"}</td>
                <td>{ready || "–"}</td>
                <td>{left || "–"}</td>
              </tr>
            ))}
            <tr className={styles.sum}>
              <td>Together</td>
              <td>{issuesIn(jobs.filter(isDone))}</td>
              <td>{issuesIn(jobs.filter(isReady))}</td>
              <td>{issuesIn(jobs.filter(needsYou))}</td>
            </tr>
          </tbody>
        </table>
      )}
      <div className={styles.closing}>
        <section>
          <h3>The bill</h3>
          <p>
            {spent !== null && `Omega cost ${usd(spent)} of the ${usd(limits.omegaUsd)} allowed. `}
            {`Tirion made ${tirionRuns} of ${limits.tirionRuns} tries. `}
            {endedAt !== null &&
              `The night took ${duration(endedAt - startedAt)}, with ${duration(limits.stopAfterMs)} allowed for work.`}
            {stopReason && ` It ended because ${stopReason}.`}
          </p>
        </section>
        <section>
          <h3>About this paper</h3>
          <p>
            Every number here was counted from the log of run {name}. The banner is written by code.
            “What went wrong” and “Best catch” are the Reporter’s words, and the reasons are the
            Planner’s and the Reviewer’s own.
          </p>
        </section>
      </div>
    </>
  );
}
