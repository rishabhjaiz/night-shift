import type { OpenFile, OpenRule } from "@nocturnal-workers/contract";

const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "INFO"];

export const issuesIn = (files: OpenFile[]): number =>
  files.reduce((sum, { issues }) => sum + issues.length, 0);

export const issueCount = (rules: OpenRule[]): number =>
  rules.reduce((sum, { files }) => sum + issuesIn(files), 0);

export function splitPath(path: string): { folder: string; file: string } {
  const end = path.lastIndexOf("/");
  return { folder: path.slice(0, Math.max(0, end)), file: path.slice(end + 1) };
}

export const shortRule = (rule: string): string => rule.slice(rule.indexOf(":") + 1);

/** SonarQube's title of the rule, or else what it says about the first issue. */
export function titleOfRule({ key, name, files }: OpenRule): string {
  const message = files[0]?.issues[0]?.message;
  // Some rules put a web address behind their words.
  return name || message?.replace(/ ?\(https?:[^)]*\)/, "") || shortRule(key);
}

export interface Filter {
  text: string;
  /** Null for all of them. */
  severity: string | null;
}

/** Rules of that severity, with only the files that have every word in their path, rule or messages. */
export function findRules(rules: OpenRule[], { text, severity }: Filter): OpenRule[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return rules.flatMap((rule) => {
    if (severity !== null && rule.severity !== severity) return [];
    const files = rule.files.filter(({ path, issues }) => {
      const all = [path, rule.key, rule.name, ...issues.map(({ message }) => message)];
      const place = all.join("\n").toLowerCase();
      return words.every((word) => place.includes(word));
    });
    return files.length > 0 ? [{ ...rule, files }] : [];
  });
}

/** The severities that occur, the worst first. */
export const severitiesOf = (rules: OpenRule[]): string[] =>
  SEVERITIES.filter((severity) => rules.some((rule) => rule.severity === severity));
