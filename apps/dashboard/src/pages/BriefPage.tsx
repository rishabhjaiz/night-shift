import type { RunSummary } from "@nocturnal-workers/contract";
import { ArrowUpRight } from "lucide-react";
import { FrontPage } from "../components/paper/FrontPage.tsx";
import { Note, Page, Problem } from "../components/ui/Page.tsx";
import { useSavedRun } from "../hooks/useSavedRun.ts";
import { clock, shortDay } from "../lib/format.ts";
import { address, paperAddress } from "../lib/route.ts";
import styles from "./BriefPage.module.css";

type Props = Readonly<{ runs: RunSummary[] | null; item: string | null }>;

/** What one night did, as a newspaper for the first coffee. The newest one, unless another was picked. */
export function BriefPage({ runs, item }: Props) {
  const nights = runs?.filter((run) => run.finished) ?? [];
  const name = item ?? nights[0]?.name;
  if (name === undefined) {
    return (
      <Page tab="brief">
        <Note>
          {runs ? "No night has finished yet. When one does, its brief is here." : "Loading…"}
        </Note>
      </Page>
    );
  }
  // The list starts with the newest night.
  const place = nights.findIndex((run) => run.name === name);
  const picker = nights.length > 1 && (
    <select
      aria-label="Night"
      value={name}
      onChange={({ target }) => {
        location.hash = address("brief", target.value);
      }}
    >
      {nights.map((run) => (
        <option key={run.name} value={run.name}>
          {`${shortDay(run.startedAt)}, ${clock(run.startedAt)}`}
        </option>
      ))}
    </select>
  );
  const tools = (
    <>
      <a className={styles.open} href={paperAddress(name)} target="_blank" rel="noreferrer">
        Read the full paper <ArrowUpRight size={15} />
      </a>
      {picker}
    </>
  );
  return (
    <Page tab="brief" tools={tools}>
      <SavedBrief key={name} name={name} number={place < 0 ? null : nights.length - place} />
    </Page>
  );
}

function SavedBrief({ name, number }: Readonly<{ name: string; number: number | null }>) {
  const run = useSavedRun(name);
  if (run === "loading") return <Note>Loading…</Note>;
  if (run === "failed") return <Problem>This brief could not be loaded.</Problem>;
  return <FrontPage run={run} number={number} />;
}
