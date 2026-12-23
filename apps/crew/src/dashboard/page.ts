import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import type { RunsAnswer } from "@nocturnal-workers/contract";

export interface Asset {
  type: string;
  body: Buffer;
}

const TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};
export const BUILT_PAGE = join(import.meta.dirname, "../../../dashboard/dist");
const DATA_PLACE = "<!--data-->";
const SAVED_COPY_PLACE = "<!--saved-copy-->";

/** The page may only load what comes from its own address, and talk to nobody else. */
export const POLICY =
  "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self'; form-action 'none'; base-uri 'none'";

/** The dashboard app as `npm run build` made it. Read once: a new build needs a new start. */
export class Page {
  /** By address, such as `/assets/index.js`. Nothing outside this list is ever served. */
  readonly assets = new Map<string, Asset>();
  private readonly html: string;

  constructor(folder: string) {
    const index = join(folder, "index.html");
    if (!existsSync(index)) throw new Error("The dashboard is not built yet. Run: npm run build");
    this.html = readFileSync(index, "utf8");
    for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
      const file = join(entry.parentPath, entry.name);
      const type = TYPES[extname(entry.name)];
      if (!entry.isFile() || !type) continue;
      const address = `/${relative(folder, file).replaceAll(sep, "/")}`;
      this.assets.set(address, { type, body: readFileSync(file) });
    }
  }

  /** With the data inside, so that the first look and a screenshot need no second request. */
  render(data: RunsAnswer): string {
    const json = JSON.stringify(data).replaceAll("<", "\\u003c");
    const script = `<script type="application/json" id="data">${json}</script>`;
    return this.html.replace(DATA_PLACE, () => script);
  }

  /** For a place without this server: the page then reads files, and brings its policy along. */
  renderSavedCopy(data: RunsAnswer): string {
    if (!this.html.includes(SAVED_COPY_PLACE)) throw new Error("The built page is too old");
    const mark = `<meta http-equiv="Content-Security-Policy" content="${POLICY}" /><meta name="saved-copy" />`;
    return this.render(data).replace(SAVED_COPY_PLACE, () => mark);
  }
}
