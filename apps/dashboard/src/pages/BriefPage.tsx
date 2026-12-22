import type { Run, RunJob, RunSummary } from "@debt-crew/contract";
import { Stat } from "../components/header/Stat.tsx";
import { LinkButton, LinkRow } from "../components/ui/LinkButton.tsx";
import { Body, Note, Page, Problem } from "../components/ui/Page.tsx";
import { useSavedRun } from "../hooks/useSavedRun.ts";
import { clock, day, firstSentence, shortDay, shorten, usd } from "../lib/format.ts";
import { isWebAddress } from "../lib/links.ts";
import { resultLine, stateOf } from "../lib/outcomes.ts";
import { address } from "../lib/route.ts";
import styles from "./BriefPage.module.css";

type Props = Readonly<{ runs: RunSummary[] | null; item: string | null }>;

/** What one night did, for the first coffee. The newest one, unless another was picked. */
export function BriefPage({ runs, item }: Props) {
  const nights = runs?.filter((run) => run.finished) ?? [];
  const name = item ?? nights[0]?.name;
  if (name === undefined) {
    return (
      <Page tab="brief">
        <Note>
          {runs ? "No night has finished yet. When one does, its brief is here." : "Loading…"}
        </Note>
      </Page>
    );
  }
  const tools = nights.length > 1 && (
    <select
      aria-label="Night"
      value={name}
      onChange={({ target }) => {
        location.hash = address("brief", target.value);
      }}
    >
      {nights.map((run) => (
        <option key={run.name} value={run.name}>
          {`${shortDay(run.startedAt)}, ${clock(run.startedAt)}`}
        </option>
      ))}
    </select>
  );
  return (
    <Page tab="brief" tools={tools}>
      <SavedBrief key={name} name={name} />
    </Page>
  );
}

function SavedBrief({ name }: Readonly<{ name: string }>) {
  const run = useSavedRun(name);
  if (run === "loading") return <Note>Loading…</Note>;
  if (run === "failed") return <Problem>This brief could not be loaded.</Problem>;
  return (
    <Body>
      <Brief run={run} />
    </Body>
  );
}

const needsYou = ({ outcome }: RunJob): boolean => outcome === "needs-you" || outcome === "error";
const isReady = ({ outcome }: RunJob): boolean => outcome === "ready";
const isDone = ({ outcome }: RunJob): boolean =>
  outcome === "closed" || outcome === "merged" || outcome === "fixed";

function Brief({ run }: Readonly<{ run: Run }>) {
  const { name, repo, startedAt, endedAt, outcomes } = run.summary;
  const { jobs, open, usd: spent, stopReason, brief } = run.details;
  const end = endedAt === null ? "" : ` to ${clock(endedAt)}`;
  const stopped = stopReason ? ` It stopped because ${stopReason}.` : "";
  return (
    <article className={styles.brief}>
      <h2 className={styles.headline}>{brief?.headline ?? resultLine(outcomes, false)}</h2>
      <p
        className={styles.soft}
      >{`${repo}, ${day(startedAt)}, ${clock(startedAt)}${end}.${stopped}`}</p>
      <LinkRow>
        <LinkButton href={address("runs", name)}>Show the run</LinkButton>
      </LinkRow>
      <dl className={styles.stats}>
        <Stat name="Fixed" value={jobs.filter(isDone).length} />
        <Stat name="Ready for you" value={jobs.filter(isReady).length} />
        <Stat name="Needs you" value={jobs.filter(needsYou).length} />
        {open && (
          <Stat
            name="SonarQube"
            value={open.after ?? open.before}
            note={open.after === null ? "open issues" : `open, was ${open.before}`}
          />
        )}
        {spent !== null && <Stat name="Omega spend" value={usd(spent)} />}
      </dl>
      <Jobs title="Needs you" jobs={jobs.filter(needsYou)} empty="Nothing needs you." />
      <Jobs title="Ready for you" jobs={jobs.filter(isReady)} />
      <Jobs title="Fixed" jobs={jobs.filter(isDone)} empty="Nothing was fixed." />
      {brief && (
        <section className={styles.words}>
          <div>
            <h2>Best catch</h2>
            <p>{brief.bestCatch}</p>
          </div>
          <div>
            <h2>What went wrong</h2>
            <p>{brief.wentWrong}</p>
          </div>
        </section>
      )}
    </article>
  );
}

type JobsProps = Readonly<{
  title: string;
  jobs: RunJob[];
  /** What to say without jobs. If missing, the section is left out then. */
  empty?: string;
}>;

function Jobs({ title, jobs, empty }: JobsProps) {
  if (jobs.length === 0 && !empty) return null;
  return (
    <section className={styles.jobs}>
      <h2>{title}</h2>
      {jobs.length === 0 && <p className={styles.soft}>{empty}</p>}
      <ul>
        {jobs.map((job) => (
          <li key={job.id}>
            <div className={styles.line}>
              <b>{job.path}</b>
              {job.pr && isWebAddress(job.pr.url) && (
                <a href={job.pr.url} target="_blank" rel="noreferrer">
                  Pull request {job.pr.number}
                </a>
              )}
            </div>
            <p>{needsYou(job) ? shorten(job.why, 300) : firstSentence(job.why)}</p>
            {job.outcome === "merged" && (
              <p className={styles.soft}>
                {stateOf(job.outcome, false)[0]}, but SonarQube has not confirmed it yet.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
