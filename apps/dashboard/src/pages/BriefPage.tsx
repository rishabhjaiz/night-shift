import type { Run, RunJob } from "@debt-crew/contract";
import { Stat } from "../components/header/Stat.tsx";
import { Card } from "../components/ui/Card.tsx";
import { LinkButton, LinkRow } from "../components/ui/LinkButton.tsx";
import { useSavedRun } from "../hooks/useSavedRun.ts";
import { clock, day, firstSentence, shorten, usd } from "../lib/format.ts";
import { isWebAddress } from "../lib/links.ts";
import { resultLine, stateOf } from "../lib/outcomes.ts";
import { address } from "../lib/route.ts";
import styles from "./BriefPage.module.css";
import page from "./Page.module.css";

/** What one night did, for the first coffee. The newest one, unless another was picked. */
export function BriefPage({ name }: Readonly<{ name: string | null }>) {
  const run = useSavedRun(name);
  if (name === null) {
    return (
      <p className={page.empty}>
        No night has finished yet. When one does, its morning brief appears here.
      </p>
    );
  }
  if (run === "loading") return <p className={page.empty}>Loading the brief…</p>;
  if (run === "failed") {
    return <p className={page.empty}>This brief could not be loaded. Pick another one.</p>;
  }
  return <Brief run={run} />;
}

const needsYou = ({ outcome }: RunJob): boolean => outcome === "needs-you" || outcome === "error";
const isReady = ({ outcome }: RunJob): boolean => outcome === "ready";
const isDone = ({ outcome }: RunJob): boolean =>
  outcome === "closed" || outcome === "merged" || outcome === "fixed";

function Brief({ run }: Readonly<{ run: Run }>) {
  const { name, repo, startedAt, endedAt, outcomes } = run.summary;
  const { jobs, open, usd: spent, stopReason, brief } = run.details;
  const end = endedAt === null ? "" : ` to ${clock(endedAt)}`;
  const stopped = stopReason ? ` Stopped because ${stopReason}.` : "";
  return (
    <main className={page.main}>
      <h1 className={styles.headline}>{brief?.headline ?? resultLine(outcomes, false)}</h1>
      <p className={page.about}>
        {`${repo}, ${day(startedAt)}, ${clock(startedAt)}${end}.${stopped}`}
      </p>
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
      <div className={styles.columns}>
        <div className={styles.jobs}>
          <Jobs title="Needs you" jobs={jobs.filter(needsYou)} empty="Nothing needs you." />
          <Jobs title="Ready for you" jobs={jobs.filter(isReady)} />
          <Jobs title="Fixed" jobs={jobs.filter(isDone)} empty="Nothing was fixed." />
        </div>
        <Card className={styles.words}>
          <h2>Best catch</h2>
          <p>{brief?.bestCatch ?? "Not saved for this night."}</p>
          <h2>What went wrong</h2>
          <p>{brief?.wentWrong ?? "Not saved for this night."}</p>
          <LinkRow>
            <LinkButton href={address("runs", name)}>Show the whole run</LinkButton>
          </LinkRow>
        </Card>
      </div>
    </main>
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
    <Card>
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
    </Card>
  );
}
