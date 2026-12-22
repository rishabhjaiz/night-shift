import { basename } from "node:path";
import { type Change, isPlainFile } from "./change.ts";

export const MAX_FILES = 3;
export const MAX_LINES = 100;

const PROTECTED_NAMES = [
  /^package\.json$/,
  /^(package-lock|npm-shrinkwrap)\.json$/,
  /^(yarn|bun|uv|poetry|Cargo|composer|Gemfile|go)\.(lock|sum)$/,
  /^(pnpm-lock\.yaml|bun\.lockb|Pipfile\.lock)$/,
  /^\.(git|npmrc|yarnrc|eslint|prettier|sonar|nvmrc)/,
  /^(eslint\.config\.|prettier\.config\.|biome\.jsonc?$|tsconfig.*\.json$)/,
  /^sonar-project\.properties$/,
];

const SWITCH_OFF = /NOSONAR|eslint-disable|@ts-(?:ignore|nocheck|expect-error)|biome-ignore/gi;

export function isProtected(path: string): boolean {
  const folders = path.split("/").slice(0, -1);
  return (
    folders.some((folder) => folder === ".github" || folder === ".git" || folder === ".husky") ||
    PROTECTED_NAMES.some((name) => name.test(basename(path)))
  );
}

export function isTest(path: string): boolean {
  return (
    /(^|\/)(tests?|__tests__|specs?)\//i.test(path) ||
    /[._-](test|spec)\.\w+$/i.test(basename(path))
  );
}

/** Why a change may not go on, in words that Tirion can act on. An empty list means it may. */
export function changeProblems(change: Change, jobPath: string): string[] {
  const { files } = change;
  if (files.length === 0) return ["Nothing was changed."];
  const problems: string[] = [];
  if (!files.some((file) => file.path === jobPath)) problems.push(`${jobPath} was not changed.`);
  if (files.length > MAX_FILES) {
    problems.push(`${files.length} files were changed. The limit is ${MAX_FILES}.`);
  }
  const lines = files.reduce((sum, file) => sum + (file.added ?? 0) + (file.removed ?? 0), 0);
  if (lines > MAX_LINES) problems.push(`${lines} lines were changed. The limit is ${MAX_LINES}.`);
  for (const file of files) {
    if (file.status === "D")
      problems.push(`${file.path} was deleted. Deleting files isn't allowed.`);
    else if (!isPlainFile(file)) problems.push(`${file.path} is not a normal file.`);
    else if (file.added === null) problems.push(`${file.path} is a binary file.`);
    else if (file.status !== "A" && file.oldMode !== file.newMode) {
      problems.push(`The permissions of ${file.path} were changed.`);
    }
    if (isProtected(file.path)) problems.push(`${file.path} may not be changed.`);
    if (isTest(file.path) && !isTest(jobPath)) {
      problems.push(`${file.path} is a test. This job may not change tests.`);
    }
  }
  if (addsSwitchOff(change.diff)) {
    problems.push("A comment that switches a rule off was added. Fix the code instead.");
  }
  return problems;
}

/** Counts, so that moving or indenting an old comment isn't taken for a new one. */
function addsSwitchOff(diff: string): boolean {
  let extra = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++") || line.startsWith("---")) continue;
    const found = line.match(SWITCH_OFF)?.length ?? 0;
    if (line.startsWith("+")) extra += found;
    if (line.startsWith("-")) extra -= found;
  }
  return extra > 0;
}
