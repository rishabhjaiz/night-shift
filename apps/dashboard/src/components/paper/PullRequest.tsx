import type { RunJob } from "@nocturnal-workers/contract";
import { isWebAddress } from "../../lib/links.ts";
import styles from "./PullRequest.module.css";

type Props = Readonly<{ job: RunJob; short?: boolean }>;

/** A link to the job's pull request, if it has one. */
export function PullRequest({ job: { pr }, short = false }: Props) {
  if (!pr || !isWebAddress(pr.url)) return null;
  const name = `Pull request ${pr.number}`;
  return (
    <a
      href={pr.url}
      target="_blank"
      rel="noreferrer"
      className={styles.link}
      data-short={short}
      aria-label={short ? name : undefined}
    >
      {short ? `PR ${pr.number}` : name}
    </a>
  );
}
