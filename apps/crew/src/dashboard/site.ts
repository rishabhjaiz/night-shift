import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRedactor, redactDeep } from "../platform/redact.ts";
import { IssueBoard, type LoadIssues } from "./open-issues.ts";
import { BUILT_PAGE, Page } from "./page.ts";
import { SavedRuns } from "./saved-runs.ts";

export interface SiteOptions {
  /** The folder with all runs. */
  root: string;
  /** The nights that may be shown. Everybody can read a site. */
  names: string[];
  /** This folder is emptied first. */
  out: string;
  issues: LoadIssues;
  /** For tests. */
  pageDir?: string;
}

/**
 * Writes the dashboard as plain files, with every answer its server would give. Such a site can be
 * put on any web server. It shows nights that are over, so it never changes. Returns their names.
 */
export async function writeSite(options: SiteOptions): Promise<string[]> {
  const { root, names, out, issues, pageDir = BUILT_PAGE } = options;
  const page = new Page(pageDir);
  const saved = new SavedRuns(root, (name) => names.includes(name));
  const redact = createRedactor();
  const clean = <T>(value: T): T => redactDeep(value, redact) as T;
  const nights = saved
    .names()
    .flatMap((name) => saved.get(name) ?? [])
    .filter((run) => run.summary.finished)
    .map(clean);
  const runs = nights.map(({ summary }) => summary);
  const newest = { runs, run: nights[0] ?? null };

  rmSync(out, { recursive: true, force: true });
  const write = (path: string, body: string | Buffer) => {
    const file = join(out, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  };
  for (const [address, { body }] of page.assets) write(address, body);
  write("index.html", page.renderSavedCopy(newest));
  // GitHub Pages would leave out some files without this.
  write(".nojekyll", "");
  write("api/runs.json", JSON.stringify(newest));
  write(
    "api/issues.json",
    JSON.stringify(clean(await new IssueBoard(issues).read(saved.results()))),
  );
  for (const run of nights) {
    const { name } = run.summary;
    write(`api/runs/${name}.json`, JSON.stringify({ runs, run }));
    for (const { id, tries } of run.details.jobs) {
      for (let number = 1; number <= tries; number++) {
        const reasoning = saved.reasoning(run, id, String(number));
        if (!reasoning) continue;
        write(`api/reasoning/${name}/${id}/${number}.json`, JSON.stringify(clean(reasoning)));
      }
    }
  }
  return runs.map(({ name }) => name);
}
