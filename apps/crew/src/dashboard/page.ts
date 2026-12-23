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
const DATA_PLACE = "<!--data-->";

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
}
