import type { Run, RunJob, Segment } from "@nocturnal-workers/contract";
import { ChevronDown } from "lucide-react";
import { clock, duration, firstSentence, shorten } from "../../lib/format.ts";
import { shortRule } from "../../lib/issues.ts";
import { isWebAddress, sonarIssue } from "../../lib/links.ts";
import { stateOf } from "../../lib/outcomes.ts";
import { type Chapter, endingOf, tellStep, titleOf } from "../../lib/story.ts";
import { TirionNotes } from "../issues/TirionNotes.tsx";
import { LinkButton, LinkRow } from "../ui/LinkButton.tsx";
import { Pill } from "../ui/Pill.tsx";
import styles from "./IssueChapter.module.css";

type Props = Readonly<{ run: Run; chapter: Chapter; isOpen: boolean; onToggle: () => void }>;

/** Closed: the problem and how it ended. Open: also the change and everyone who had a say in it. */
export function IssueChapter({ run, chapter, isOpen, onToggle }: Props) {
  const { job, steps } = chapter;
  const running = run.summary.endedAt === null;
  const [state, tone] = stateOf(job.outcome, running);
  return (
    <article>
      <h3 className={styles.title}>
        <button type="button" aria-expanded={isOpen} onClick={onToggle}>
          <span className={styles.name}>{titleOf(job.paths)}</span>
          <Pill text={state} tone={tone} />
          <ChevronDown size={18} />
        </button>
      </h3>
      <p>{job.tries > 0 ? firstSentence(job.why) : job.why}</p>
      <p className={styles.ending}>
        {endingOf(job) ??
          (running ? "The crew is working on it now." : "The run ended before this was done.")}
      </p>
      {isOpen && (
        <div className={styles.inside}>
          {steps.length > 0 && <Steps steps={steps} />}
          {job.tries > 0 && (
            <TirionNotes
              run={run.summary.name}
              job={job.id}
              number={job.tries}
              version={steps.length}
            />
          )}
          <Links job={job} project={run.details.project} />
          <p className={styles.place}>
            Rule {shortRule(job.rule)}
            {job.severity && `, ${job.severity.toLowerCase()}`}, in {job.paths.join(", ")}
          </p>
        </div>
      )}
    </article>
  );
}

function Steps({ steps }: Readonly<{ steps: Segment[] }>) {
  return (
    <section>
      <h4>How it went</h4>
      <ol className={styles.steps}>
        {steps.map((step) => {
          const { who, did, words } = tellStep(step);
          return (
            <li key={`${step.from} ${step.lane} ${step.message}`} data-refused={step.refused}>
              <time>{clock(step.to)}</time>
              <div>
                <p>
                  <b>{who}</b> {did}
                </p>
                {words && <p className={styles.words}>{shorten(words, 320)}</p>}
              </div>
              <span className={styles.took}>{duration(step.to - step.from)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Links({ job, project }: Readonly<{ job: RunJob; project: string }>) {
  const [issue] = job.issues;
  const pr = job.pr && isWebAddress(job.pr.url) ? job.pr : null;
  if (!pr && !issue) return null;
  return (
    <LinkRow>
      {pr && <LinkButton href={pr.url}>Open pull request {pr.number}</LinkButton>}
      {issue && <LinkButton href={sonarIssue(project, issue)}>Open in SonarQube</LinkButton>}
    </LinkRow>
  );
}
