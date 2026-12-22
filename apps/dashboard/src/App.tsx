import { useLayoutEffect, useState } from "react";
import { Shell } from "./components/shell/Shell.tsx";
import { useIssues } from "./hooks/useIssues.ts";
import { useRoute } from "./hooks/useRoute.ts";
import { useRuns } from "./hooks/useRuns.ts";
import { type Filter, issueCount } from "./lib/issues.ts";
import { BriefPage } from "./pages/BriefPage.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { IssuesPage } from "./pages/IssuesPage.tsx";
import { RunPage } from "./pages/RunPage.tsx";
import { RunsPage } from "./pages/RunsPage.tsx";

export function App() {
  const { tab, item } = useRoute();
  const issues = useIssues();
  const openRun = tab === "runs" ? item : null;
  const { answer, failed } = useRuns(openRun);
  // Kept here, so that the list is the same after a look at another page.
  const [filter, setFilter] = useState<Filter>({ text: "", severity: null });

  // Before the pages' own effects, since one of them may scroll to what is open.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another tab starts at its top.
  useLayoutEffect(() => {
    void scrollTo(0, 0);
  }, [tab]);

  const page = () => {
    if (tab === "brief") return <BriefPage runs={answer?.runs ?? null} item={item} />;
    if (tab === "issues") {
      return <IssuesPage answer={issues} open={item} filter={filter} onFilter={setFilter} />;
    }
    if (tab === "home") return <HomePage answer={answer} issues={issues} failed={failed} />;
    if (item === null) return <RunsPage runs={answer?.runs ?? null} failed={failed} />;
    return <RunPage key={item} name={item} run={answer?.run ?? null} failed={failed} />;
  };

  return (
    <Shell
      tab={tab}
      openRun={openRun}
      runs={answer?.runs ?? []}
      issues={issues?.list ? issueCount(issues.list.rules) : null}
    >
      {page()}
    </Shell>
  );
}
