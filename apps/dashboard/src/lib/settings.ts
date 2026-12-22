export interface SettingLine {
  id: number;
  indent: number;
  key: string | null;
  value: string;
  /** An empty filter lets everything through, which "[]" alone doesn't say. */
  meansAll: boolean;
}

const FILTERS = new Set(["software_quality", "severity", "rules", "tags", "languages"]);

function readLine(line: string, id: number): SettingLine {
  const text = line.trimStart();
  const key = /^\w+(?=:)/.exec(text)?.[0] ?? null;
  const value = key === null ? text : text.slice(key.length + 1).trim();
  const meansAll = value === "[]" && key !== null && FILTERS.has(key);
  return { id, indent: line.length - text.length, key, value, meansAll };
}

/** A `tonight.yml` as blocks of lines, split where the file has an empty line. */
export function readSettings(text: string): SettingLine[][] {
  const blocks: SettingLine[][] = [[]];
  for (const [id, line] of text.trim().split("\n").entries()) {
    if (line === "") blocks.push([]);
    else blocks.at(-1)?.push(readLine(line, id));
  }
  return blocks;
}
