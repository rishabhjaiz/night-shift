import { useState } from "react";
import { Shell } from "./components/shell/Shell.tsx";
import { useIssues } from "./hooks/useIssues.ts";
import { useRoute } from "./hooks/useRoute.ts";
import { useRuns } from "./hooks/useRuns.ts";
import { type Filter, issueCount } from "./lib/issues.ts";
import { BriefPage } from "./pages/BriefPage.tsx";
import { IssuePage } from "./pages/IssuePage.tsx";
import { IssuesPage } from "./pages/IssuesPage.tsx";
import { RunPage } from "./pages/RunPage.tsx";
import { RunsPage } from "./pages/RunsPage.tsx";

export function App() {
  const { tab, item } = useRoute();
  const issues = useIssues();
  const openRun = tab === "runs" ? item : null;
  const { answer, failed } = useRuns(openRun);
  // Kept here, so that the list is the same after a look at one issue.
  const [filter, setFilter] = useState<Filter>({ text: "", severity: null });

  const page = () => {
    if (tab === "brief") return <BriefPage runs={answer?.runs ?? null} item={item} />;
    if (tab === "runs") {
      if (item === null) return <RunsPage runs={answer?.runs ?? null} failed={failed} />;
      return <RunPage key={item} name={item} run={answer?.run ?? null} failed={failed} />;
    }
    if (item === null || !issues?.list) {
      return <IssuesPage answer={issues} filter={filter} onFilter={setFilter} />;
    }
    return <IssuePage key={item} list={issues.list} id={item} />;
  };

  return (
    <Shell
      tab={tab}
      openRun={openRun}
      runs={answer?.runs ?? []}
      issues={issues?.list ? issueCount(issues.list.jobs) : null}
    >
      {page()}
    </Shell>
  );
}
