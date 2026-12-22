import type { ReasoningStep } from "@nocturnal-workers/contract";
import { useReasoning } from "../../hooks/useReasoning.ts";
import { readDiff } from "../../lib/diff.ts";
import { clock, count } from "../../lib/format.ts";
import styles from "./TirionNotes.module.css";

type Props = Readonly<{ run: string; job: string; number: number; version: number }>;

/** The change of the last try, and what Tirion said and did on the way to it. */
export function TirionNotes({ run, job, number, version }: Props) {
  const reasoning = useReasoning(run, job, number, version);
  if (reasoning === "loading") return null;
  if (reasoning === "failed") {
    return (
      <p className={styles.failed}>
        Tirion's notes could not be loaded. Reload the page to try again.
      </p>
    );
  }
  const { decision, steps, diff } = reasoning;
  return (
    <>
      {diff && <Change diff={diff} />}
      {decision?.why && (
        <>
          <h4>Why Tirion did it this way</h4>
          <p>{decision.why}</p>
        </>
      )}
      {decision?.unsure && (
        <>
          <h4>What Tirion wasn't sure about</h4>
          <p>{decision.unsure}</p>
        </>
      )}
      {steps && steps.length > 0 && <Steps steps={steps} />}
    </>
  );
}

function Change({ diff }: Readonly<{ diff: string }>) {
  return (
    <>
      <h4>What changed</h4>
      <div className={styles.diff}>
        {readDiff(diff).map(({ id, kind, text }) => (
          <div key={id} data-kind={kind}>
            {text}
          </div>
        ))}
      </div>
    </>
  );
}

function Steps({ steps }: Readonly<{ steps: ReasoningStep[] }>) {
  return (
    <details className={styles.steps}>
      <summary>Tirion's {count(steps.length, "step")}</summary>
      {steps.map(({ time, kind, tool, text }, place) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the steps of a finished try never move.
        <div key={place}>
          <b>{`${clock(time)} ${kind}${tool ? ` (${tool})` : ""}`}</b>
          <pre>{text}</pre>
        </div>
      ))}
    </details>
  );
}
