import type { IssuesAnswer, Run, RunsAnswer } from "@nocturnal-workers/contract";
import { ActivityMap } from "../components/home/ActivityMap.tsx";
import { FirstTryGauge } from "../components/home/FirstTryGauge.tsx";
import { LatestFixes } from "../components/home/LatestFixes.tsx";
import { RuleChart } from "../components/home/RuleChart.tsx";
import { BigNumber } from "../components/ui/BigNumber.tsx";
import { Card } from "../components/ui/Card.tsx";
import { LinkButton } from "../components/ui/LinkButton.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { useNow } from "../hooks/useNow.ts";
import { clock, count, shortDay } from "../lib/format.ts";
import { address } from "../lib/route.ts";
import styles from "./HomePage.module.css";

type Props = Readonly<{
  answer: RunsAnswer | null;
  issues: IssuesAnswer | null;
  failed: boolean;
}>;

/** The last night and what is still open, at a glance. */
export function HomePage({ answer, issues, failed }: Props) {
  const run = answer?.run ?? null;
  const rules = issues?.list?.rules ?? null;
  const about = run ? run.summary.repo : undefined;
  const finished = answer?.runs.some((one) => one.finished);
  return (
    <Page
      tab="home"
      about={about}
      tools={
        finished && (
          <LinkButton href={address("brief")} main>
            Read the morning brief
          </LinkButton>
        )
      }
    >
      {failed && <Problem>The dashboard does not answer. Is it still running?</Problem>}
      <div className={styles.grid}>
        {run && <Numbers run={run} />}
        <div className={styles.wide}>
          {rules ? (
            <RuleChart rules={rules} />
          ) : (
            <Card title="Open issues by rule">
              <Note>{issues?.problem ?? "Asking SonarQube…"}</Note>
            </Card>
          )}
        </div>
        {run && <Night run={run} />}
      </div>
      {answer && !run && (
        <Note>
          No runs yet. Start one with <code>npm run crew</code>.
        </Note>
      )}
    </Page>
  );
}

function Numbers({ run }: Readonly<{ run: Run }>) {
  const { name, startedAt, endedAt, fixed } = run.summary;
  const { open, usd, tirionRuns } = run.details;
  const end = endedAt === null ? "now" : clock(endedAt);
  const [dollars = "0", cents = "00"] = (usd ?? 0).toFixed(2).split(".");
  return (
    <>
      <div className={styles.number}>
        <BigNumber
          title="Issues fixed"
          value={String(fixed)}
          foot={`${shortDay(startedAt)}, ${clock(startedAt)} to ${end}`}
          link={{ href: address("runs", name), label: "Open the run" }}
        />
      </div>
      <div className={styles.number}>
        <BigNumber
          title="Open in SonarQube"
          value={open ? String(open.after ?? open.before) : "–"}
          {...(open?.after != null ? { small: ` was ${open.before}` } : {})}
          foot={
            open?.after == null ? "At the start of the run" : "After the run, with all severities"
          }
          link={{ href: address("issues"), label: "Show the open issues" }}
        />
      </div>
      <div className={styles.number}>
        <BigNumber
          title="Spent on Omega"
          value={usd === null ? "–" : `$${dollars}`}
          {...(usd === null ? {} : { small: `.${cents}` })}
          foot={`${count(tirionRuns, "Tirion run")} on top, from your own plan`}
          link={{ href: address("runs", name), label: "Open the run" }}
        />
      </div>
    </>
  );
}

function Night({ run }: Readonly<{ run: Run }>) {
  const { startedAt, endedAt, name } = run.summary;
  const end = useNow(endedAt);
  return (
    <>
      <div className={styles.small}>
        <FirstTryGauge jobs={run.details.jobs} />
      </div>
      <div className={styles.small}>
        <ActivityMap segments={run.details.segments} start={startedAt} end={end} />
      </div>
      <div className={styles.wide}>
        <LatestFixes jobs={run.details.jobs} run={name} running={endedAt === null} />
      </div>
    </>
  );
}
