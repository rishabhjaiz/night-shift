import { isNode, parseDocument } from "yaml";
import { ConfigError } from "./config.ts";
import { parseConfig } from "./load.ts";

type Kind = "word" | "number" | "list" | "upper list" | "lower list";

/**
 * What may be changed from outside this computer. The target and its commands are left out on
 * purpose: those are run as they are.
 */
const EDITABLE: Record<string, Kind> = {
  "issues.software_quality": "upper list",
  "issues.severity": "upper list",
  "issues.rules": "list",
  "issues.tags": "list",
  "issues.languages": "lower list",
  "issues.skip_paths": "list",
  merge: "word",
  max_repair_tries: "number",
  stop_after: "word",
  "budget.omega_usd": "number",
  "budget.tirion_runs": "number",
  "slack.updates": "word",
  "screenshots.every": "word",
  "screenshots.to_slack": "word",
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

/** Changes one setting in the text of a tonight.yml. Throws if the result would not be valid. */
export function editSetting(source: string, wanted: string, text: string): Edit {
  const found = Object.entries(EDITABLE).find(
    ([path]) => path === wanted || shortName(path) === wanted,
  );
  if (!found) {
    throw new ConfigError(
      `${wanted}: can't be changed here. You can change: ${EDITABLE_NAMES.join(", ")}`,
    );
  }
  if (text === "") throw new ConfigError(`${wanted}: say the new value too`);
  const [path, kind] = found;
  const keys = path.split(".");
  const document = parseDocument(source);
  if (document.errors.length > 0) throw new ConfigError("The file is not valid YAML right now");

  const old = document.getIn(keys, true);
  const before = show(isNode(old) ? old.toJS(document) : old);
  const value = readValue(kind, text);
  if (Array.isArray(value)) {
    const list = document.createNode(value, { flow: true });
    if (isNode(old)) list.comment = old.comment;
    document.setIn(keys, list);
  } else document.setIn(keys, value);

  const changed = document.toString({ lineWidth: 0, flowCollectionPadding: false });
  parseConfig(changed);
  return { source: changed, name: shortName(path), before, after: show(value) };
}
