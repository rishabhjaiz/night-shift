import type { RunSummary } from "@debt-crew/contract";
import { OpenIssueList } from "./components/sidebar/OpenIssueList.tsx";
import { RunList } from "./components/sidebar/RunList.tsx";
import { type MenuItem, Sidebar } from "./components/sidebar/Sidebar.tsx";
import { useIssues } from "./hooks/useIssues.ts";
import { useRoute } from "./hooks/useRoute.ts";
import { useRuns } from "./hooks/useRuns.ts";
import { clock, shortDay } from "./lib/format.ts";
import { shortRule, splitPath } from "./lib/issues.ts";
import { resultLine } from "./lib/outcomes.ts";
import { BriefPage } from "./pages/BriefPage.tsx";
import { IssuesPage } from "./pages/IssuesPage.tsx";
import styles from "./pages/Page.module.css";
import { RunPage } from "./pages/RunPage.tsx";

const runMenu = (runs: RunSummary[]): MenuItem[] =>
  runs.map(({ name, startedAt, endedAt, outcomes }) => ({
    item: name,
    label: `${shortDay(startedAt)} ${clock(startedAt)}, ${resultLine(outcomes, endedAt === null)}`,
  }));

export function App() {
  const { tab, item } = useRoute();
  const issues = useIssues();
  const { answer, failed } = useRuns(tab === "runs" ? item : null);

  if (tab === "issues") {
    const jobs = issues?.list?.jobs ?? null;
    const menu = (jobs ?? []).map(({ id, path, rule }) => ({
      item: id,
      label: `${splitPath(path).file}, ${shortRule(rule)}`,
    }));
    return (
      <div className={styles.page}>
        <Sidebar tab={tab} menu={menu} current={item}>
          <OpenIssueList jobs={jobs} current={item} />
        </Sidebar>
        <IssuesPage answer={issues} item={item} />
      </div>
    );
  }

  const all = answer?.runs ?? [];
  const shown = tab === "brief" ? all.filter((run) => run.finished) : all;
  // Without a choice, the server picks the run, and the newest brief is the one to read.
  const usual = tab === "brief" ? shown[0]?.name : answer?.run?.summary.name;
  const current = item ?? usual ?? null;
  return (
    <div className={styles.page}>
      <Sidebar tab={tab} menu={runMenu(shown)} current={current}>
        <RunList runs={shown} current={current} tab={tab} />
      </Sidebar>
      {tab === "runs" ? (
        <RunPage answer={answer} failed={failed} wanted={item} />
      ) : (
        <BriefPage key={current} name={current} />
      )}
    </div>
  );
}
