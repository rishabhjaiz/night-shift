import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import type { IssuesAnswer, ReasoningAnswer, RunsAnswer } from "@nocturnal-workers/contract";
import { IssueBoard, type LoadIssues } from "./open-issues.ts";
import { Page } from "./page.ts";
import { SavedRuns } from "./saved-runs.ts";

const BUILT_PAGE = join(import.meta.dirname, "../../../dashboard/dist");

/** The page may only load what this server sends, and talk to nobody else. */
const POLICY =
  "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";

interface Answer {
  status: number;
  type: string;
  body: string | Buffer;
}

const text = (status: number, body: string): Answer => ({ status, type: "text/plain", body });
const json = (body: RunsAnswer | IssuesAnswer | ReasoningAnswer): Answer => ({
  status: 200,
  type: "application/json",
  body: JSON.stringify(body),
});

interface Sources {
  page: Page;
  runs: SavedRuns;
  issues: IssueBoard;
  /** The run that is shown when the address names none. */
  current: string | null;
}

async function answer(sources: Sources, request: IncomingMessage): Promise<Answer> {
  const { page, runs, issues, current } = sources;
  // Other websites could point their own name at this address. They can't fake this header.
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(request.headers.host ?? "")) {
    return text(403, "Only for this computer");
  }
  if (request.method !== "GET") return text(405, "Read only");
  const { pathname, searchParams } = new URL(request.url ?? "/", "http://localhost");
  const asset = page.assets.get(pathname);
  if (asset) return { status: 200, ...asset };
  if (pathname === "/api/issues") return json(await issues.read(runs.results()));

  const asked = searchParams.get("run");
  const name = asked ?? current;
  const run = name === null ? null : runs.get(name);
  if (asked !== null && !run) return text(404, "Not found");
  if (pathname === "/") {
    const body = page.render({ runs: runs.list(), run });
    return { status: 200, type: "text/html; charset=utf-8", body };
  }
  if (pathname === "/api/runs") return json({ runs: runs.list(), run });
  if (pathname === "/api/reasoning" && run) {
    const found = runs.reasoning(run, searchParams.get("job"), searchParams.get("try"));
    if (found) return json(found);
  }
  return text(404, "Not found");
}

function send(response: ServerResponse, { status, type, body }: Answer): void {
  response
    .writeHead(status, {
      "content-type": type,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": POLICY,
    })
    .end(body);
}

export interface Dashboard {
  url: string;
  server: Server;
}

export interface DashboardOptions {
  /** The folder with all runs. */
  root: string;
  /** The run to show first. It may not have started yet. */
  current: string | null;
  port: number;
  issues: LoadIssues;
  /** For tests. */
  pageDir?: string;
}

/** Shows the runs and the open issues. It changes nothing, and only this computer can reach it. */
export async function startDashboard(options: DashboardOptions): Promise<Dashboard> {
  const { root, current, port, issues, pageDir = BUILT_PAGE } = options;
  const sources = {
    page: new Page(pageDir),
    runs: new SavedRuns(root),
    issues: new IssueBoard(issues),
    current,
  };
  const server = createServer((request, response) => {
    answer(sources, request)
      .then((found) => send(response, found))
      .catch(() => response.writeHead(500).end());
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, server };
}
