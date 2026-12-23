import type { IssuesAnswer } from "@nocturnal-workers/contract";
import { RuleGroup } from "../components/issues/RuleGroup.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { capitalize, clock, count, shortDay } from "../lib/format.ts";
import { type Filter, findRules, issueCount, severitiesOf } from "../lib/issues.ts";

type Props = Readonly<{
  answer: IssuesAnswer | null;
  /** The key of the rule that is open. */
  open: string | null;
  filter: Filter;
  onFilter: (filter: Filter) => void;
}>;

/** What SonarQube still finds with the filters in `tonight.yml`, in the order the crew works on it. */
export function IssuesPage({ answer, open, filter, onFilter }: Props) {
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
  const { rules, readAt, skipped, project } = list;
  const found = findRules(rules, filter);
  const left = skipped > 0 ? `, ${skipped} left out by skip_paths` : "";
  const tools = (
    <>
      <input
        type="search"
        placeholder="Search"
        aria-label="Search files and rules"
        value={filter.text}
        onChange={({ target }) => onFilter({ ...filter, text: target.value })}
      />
      <select
        aria-label="Severity"
        value={filter.severity ?? ""}
        onChange={({ target }) => onFilter({ ...filter, severity: target.value || null })}
      >
        <option value="">All severities</option>
        {severitiesOf(rules).map((severity) => (
          <option key={severity} value={severity}>
            {capitalize(severity.toLowerCase())}
          </option>
        ))}
      </select>
    </>
  );
  return (
    <Page
      tab="issues"
      about={`${count(issueCount(found), "issue")} under ${count(found.length, "rule")}, in the order the crew takes them`}
      tools={tools}
    >
      {problem && <Problem>{`${problem}. This is the list from ${clock(readAt)}.`}</Problem>}
      {found.map((rule) => (
        <RuleGroup
          key={rule.key}
          rule={rule}
          project={project}
          isPicked={rule.key === open}
          // Someone who searches wants to see what was found.
          isOpen={rule.key === open || filter.text.trim() !== ""}
        />
      ))}
      <Note>
        {found.length === 0 && (rules.length === 0 ? "No open issues. " : "Nothing found. ")}
        {`Read from SonarQube on ${shortDay(readAt)} at ${clock(readAt)} with the filters in tonight.yml${left}.`}
      </Note>
    </Page>
  );
}
