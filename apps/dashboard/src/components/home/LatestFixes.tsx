import type { RunJob } from "@nocturnal-workers/contract";
import { shortRule } from "../../lib/issues.ts";
import { isWebAddress } from "../../lib/links.ts";
import { stateOf } from "../../lib/outcomes.ts";
import { address } from "../../lib/route.ts";
import { titleOf } from "../../lib/story.ts";
import { Card } from "../ui/Card.tsx";
import { Arrow } from "../ui/LinkButton.tsx";
import { Note } from "../ui/Page.tsx";
import { Pill } from "../ui/Pill.tsx";
import styles from "./LatestFixes.module.css";

const SHOWN = 5;

type Props = Readonly<{ jobs: RunJob[]; run: string; running: boolean }>;

/** The last jobs of the run, the newest first. */
export function LatestFixes({ jobs, run, running }: Props) {
  const latest = jobs.slice(-SHOWN).reverse();
  return (
    <Card
      title="Latest work"
      action={<Arrow href={address("runs", run)} label="Open the whole run" />}
    >
      {latest.length === 0 && <Note>The Planner has not picked an issue yet.</Note>}
      {latest.length > 0 && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Where</th>
              <th>Rule</th>
              <th>Issues</th>
              <th>Tries</th>
              <th>Pull request</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {latest.map(({ id, paths, rule, issues, tries, pr, outcome }) => {
              const [text, tone] = stateOf(outcome, running);
              return (
                <tr key={id}>
                  <td>{titleOf(paths)}</td>
                  <td>{shortRule(rule)}</td>
                  <td>{issues.length}</td>
                  <td>{tries}</td>
                  <td>
                    {pr && isWebAddress(pr.url) ? (
                      <a href={pr.url} target="_blank" rel="noreferrer">
                        #{pr.number}
                      </a>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td>
                    <Pill text={text} tone={tone} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}
