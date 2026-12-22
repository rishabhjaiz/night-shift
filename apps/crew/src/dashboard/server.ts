import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { basename, dirname, join } from "node:path";
import type { ReasoningAnswer, RunsAnswer } from "@debt-crew/contract";
import { Page } from "./page.ts";
import { SavedRuns } from "./saved-runs.ts";

const BUILT_PAGE = join(import.meta.dirname, "../../../dashboard/dist");

/** The page may only load what this server sends, and talk to nobody else. */
const POLICY =
  "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";

interface Answer {
  status: number;
  type: string;
  body: string | Buffer;
}

const text = (status: number, body: string): Answer => ({ status, type: "text/plain", body });
const json = (body: RunsAnswer | ReasoningAnswer): Answer => ({
  status: 200,
  type: "application/json",
  body: JSON.stringify(body),
});

/** `current` is the run that is shown when the address names none. */
function answer(runs: SavedRuns, page: Page, current: string, request: IncomingMessage): Answer {
  // Other websites could point their own name at this address. They can't fake this header.
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(request.headers.host ?? "")) {
    return text(403, "Only for this computer");
  }
  if (request.method !== "GET") return text(405, "Read only");
  const url = new URL(request.url ?? "/", "http://localhost");
  const asset = page.assets.get(url.pathname);
  if (asset) return { status: 200, ...asset };

  const name = url.searchParams.get("run") ?? current;
  const run = runs.get(name);
  if (!run) {
    return name === current
      ? text(503, "The night has not started yet. Reload in a minute.")
      : text(404, "Not found");
  }
  if (url.pathname === "/") {
    const body = page.render({ runs: runs.list(), run });
    return { status: 200, type: "text/html; charset=utf-8", body };
  }
  if (url.pathname === "/api/runs") return json({ runs: runs.list(), run });
  if (url.pathname === "/api/reasoning") {
    const { searchParams } = url;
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

/** Shows this run, and the others in its folder. It only reads files, and only this computer can reach it. */
export async function startDashboard(
  runDir: string,
  port: number,
  pageDir = BUILT_PAGE,
): Promise<Dashboard> {
  const page = new Page(pageDir);
  const runs = new SavedRuns(dirname(runDir));
  const server = createServer((request, response) => {
    try {
      send(response, answer(runs, page, basename(runDir), request));
    } catch {
      response.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, server };
}
