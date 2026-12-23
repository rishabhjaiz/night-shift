import { isNode, parseDocument } from "yaml";
import { ConfigError } from "./config.ts";
import { parseConfig } from "./load.ts";

type Kind = "word" | "number" | "list" | "upper list" | "lower list";

/**
 * What may be changed from outside this computer. The target and its commands are left out on
 * purpose: those are run as they are.
 */
const EDITABLE: Record<string, { kind: Kind; example: string }> = {
  "issues.software_quality": { kind: "upper list", example: "SECURITY, RELIABILITY" },
  "issues.severity": { kind: "upper list", example: "BLOCKER, HIGH" },
  "issues.rules": { kind: "list", example: "typescript:S9383" },
  "issues.tags": { kind: "list", example: "all" },
  "issues.languages": { kind: "lower list", example: "ts, js" },
  "issues.skip_paths": { kind: "list", example: "test/**" },
  merge: { kind: "word", example: "never" },
  max_repair_tries: { kind: "number", example: "2" },
  stop_after: { kind: "word", example: "90m" },
  "budget.omega_usd": { kind: "number", example: "5" },
  "budget.tirion_runs": { kind: "number", example: "80" },
  "screenshots.every": { kind: "word", example: "30m" },
};

const shortName = (path: string): string => path.slice(path.lastIndexOf(".") + 1);

export const EDITABLE_NAMES = Object.keys(EDITABLE).map(shortName);

function readValue(kind: Kind, text: string): string | number | string[] {
  if (kind === "word") return text;
  if (kind === "number") return Number(text);
  if (/^(?:all|none|\[\])$/i.test(text)) return [];
  const items = text.split(/[\s,]+/).filter(Boolean);
  if (kind === "upper list") return items.map((item) => item.toUpperCase());
  return kind === "lower list" ? items.map((item) => item.toLowerCase()) : items;
}

function show(value: unknown): string {
  if (value === undefined || value === null) return "not set";
  if (Array.isArray(value)) return value.join(", ") || "empty";
  return String(value);
}

export interface Edit {
  /** The whole file with the change in it. Comments stay. */
  source: string;
  name: string;
  before: string;
  after: string;
}

function find(wanted: string): { name: string; keys: string[]; kind: Kind; example: string } {
  const lower = wanted.toLowerCase();
  const found = Object.entries(EDITABLE).find(
    ([path]) => path === lower || shortName(path) === lower,
  );
  if (!found) {
    throw new ConfigError(
      `${wanted}: can't be changed here. You can change: ${EDITABLE_NAMES.join(", ")}`,
    );
  }
  const [path, rest] = found;
  return { name: shortName(path), keys: path.split("."), ...rest };
}

function open(source: string, keys: string[]) {
  const document = parseDocument(source);
  if (document.errors.length > 0) throw new ConfigError("The file is not valid YAML right now");
  const old = document.getIn(keys, true);
  return { document, old, now: show(isNode(old) ? old.toJS(document) : old) };
}

/** One setting as it is now, with an example of what it could be. */
export function readSetting(
  source: string,
  wanted: string,
): { name: string; now: string; example: string } {
  const { name, keys, example } = find(wanted);
  return { name, now: open(source, keys).now, example };
}

/** Changes one setting in the text of a tonight.yml. Throws if the result would not be valid. */
export function editSetting(source: string, wanted: string, text: string): Edit {
  const { name, keys, kind } = find(wanted);
  if (text === "") throw new ConfigError(`${wanted}: say the new value too`);
  const { document, old, now: before } = open(source, keys);
  const value = readValue(kind, text);
  if (Array.isArray(value)) {
    const list = document.createNode(value, { flow: true });
    if (isNode(old)) list.comment = old.comment;
    document.setIn(keys, list);
  } else document.setIn(keys, value);

  const changed = document.toString({ lineWidth: 0, flowCollectionPadding: false });
  parseConfig(changed);
  return { source: changed, name, before, after: show(value) };
}
