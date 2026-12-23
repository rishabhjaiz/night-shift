import type { Run } from "@nocturnal-workers/contract";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Broadsheet, WIDE } from "../components/broadsheet/Broadsheet.tsx";
import { Fitting } from "../components/broadsheet/Fitting.tsx";
import { makePages } from "../components/broadsheet/pages.tsx";
import { Note, Problem } from "../components/ui/Page.tsx";
import { useMedia } from "../hooks/useMedia.ts";
import { useRuns } from "../hooks/useRuns.ts";
import { useSavedRun } from "../hooks/useSavedRun.ts";
import { address, paperAddress } from "../lib/route.ts";

type Props = Readonly<{ name: string; page: number }>;

/** One night as a whole newspaper, over the full window. */
export function PaperPage({ name, page }: Props) {
  const run = useSavedRun(name);
  const { answer } = useRuns(name);
  const nights = answer?.runs.filter(({ finished }) => finished) ?? [];
  // The list starts with the newest night.
  const place = nights.findIndex((night) => night.name === name);
  useEffect(() => {
    const before = document.title;
    document.title = "The Nocturnal Times";
    return () => {
      document.title = before;
    };
  }, []);
  if (run === "loading" || !answer) return <Note>Loading…</Note>;
  if (run === "failed") return <Problem>This paper could not be loaded.</Problem>;
  return <Paper run={run} number={place < 0 ? null : nights.length - place} page={page} />;
}

type PaperProps = Readonly<{ run: Run; number: number | null; page: number }>;

function Paper({ run, number, page }: PaperProps) {
  const { name } = run.summary;
  const wide = useMedia(WIDE);
  const [sizes, setSizes] = useState<number[] | null>(null);
  const pages = useMemo(() => makePages(run, number, sizes ?? []), [run, number, sizes]);
  // The page stays in the address, so that a reload opens the same one.
  const remember = useCallback(
    (at: number) => history.replaceState(null, "", paperAddress(name, at + 1)),
    [name],
  );
  // A phone shows pages as long as their text, so there is nothing to fit.
  if (wide && !sizes) return <Fitting pages={pages} onSizes={setSizes} />;
  return (
    <Broadsheet
      pages={pages}
      first={Math.min(pages.length, Math.max(1, page)) - 1}
      exit={<a href={address("brief", name)}>To the dashboard</a>}
      onPage={remember}
    />
  );
}
