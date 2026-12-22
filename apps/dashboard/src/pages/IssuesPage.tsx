import type { IssuesAnswer, OpenJob } from "@debt-crew/contract";
import { ListGroup, ListRow } from "../components/list/List.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { capitalize, clock, count } from "../lib/format.ts";
import { bySeverity, type Filter, findJobs, problemOf, splitPath } from "../lib/issues.ts";
import { stateOf } from "../lib/outcomes.ts";
import { address } from "../lib/route.ts";

type Props = Readonly<{
  answer: IssuesAnswer | null;
  filter: Filter;
  onFilter: (filter: Filter) => void;
}>;

/** What SonarQube still finds with the filters in `tonight.yml`, the worst first. */
export function IssuesPage({ answer, filter, onFilter }: Props) {
  if (!answer?.list) {
    return (
      <Page tab="issues">
        {answer ? (
          <Problem>{`The issues could not be loaded. ${answer.problem}`}</Problem>
        ) : (
          <Note>Asking SonarQube…</Note>
        )}
      </Page>
    );
  }
  const { list, problem } = answer;
  const { jobs, readAt, skipped } = list;
  const found = findJobs(jobs, filter);
  const left = skipped > 0 ? `, ${skipped} left out by skip_paths` : "";
  const tools = (
    <>
      <input
        type="search"
        placeholder="Search"
        aria-label="Search files and problems"
        value={filter.text}
        onChange={({ target }) => onFilter({ ...filter, text: target.value })}
      />
      <select
        aria-label="Severity"
        value={filter.severity ?? ""}
        onChange={({ target }) => onFilter({ ...filter, severity: target.value || null })}
      >
        <option value="">All severities</option>
        {bySeverity(jobs).map(({ severity }) => (
          <option key={severity} value={severity}>
            {capitalize(severity.toLowerCase())}
          </option>
        ))}
      </select>
    </>
  );
  return (
    <Page tab="issues" tools={tools}>
      {problem && <Problem>{`${problem}. This is the list from ${clock(readAt)}.`}</Problem>}
      {bySeverity(found).map(({ severity, issues, jobs: own }) => (
        <ListGroup key={severity} title={capitalize(severity.toLowerCase())} count={issues}>
          {own.map((job) => (
            <JobRow key={job.id} job={job} />
          ))}
        </ListGroup>
      ))}
      <Note>
        {found.length === 0 && (jobs.length === 0 ? "No open issues. " : "Nothing found. ")}
        {`Read from SonarQube at ${clock(readAt)} with the filters in tonight.yml${left}.`}
      </Note>
    </Page>
  );
}

function JobRow({ job }: Readonly<{ job: OpenJob }>) {
  const { id, path, issues, last } = job;
  const [state, tone] = last ? stateOf(last.outcome, last.running) : [];
  const line = issues[0]?.line ?? null;
  const where = line === null ? "" : `Line ${line}`;
  return (
    <ListRow
      href={address("issues", id)}
      title={problemOf(job)}
      about={splitPath(path).file}
      {...(state && tone ? { state, tone } : {})}
      end={issues.length > 1 ? count(issues.length, "place") : where}
    />
  );
}
