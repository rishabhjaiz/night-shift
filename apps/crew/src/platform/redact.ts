import { homedir } from "node:os";
import { stripVTControlCharacters } from "node:util";

const TOKEN_SHAPES = [
  /sk-[A-Za-z0-9_-]{16,}/g,
  /gh[pousr]_[A-Za-z0-9]{20,}/g,
  /github_pat_\w{20,}/g,
  /xox[a-z]-[A-Za-z0-9-]{10,}/g,
  /xapp-[A-Za-z0-9-]{10,}/g,
  /sq[apu]_[A-Za-z0-9]{20,}/g,
  /AKIA[A-Z0-9]{16}/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
];

function secretValues(env: NodeJS.ProcessEnv): string[] {
  return Object.entries(env)
    .filter(([name]) => /TOKEN|SECRET|PASSWORD|API_KEY/.test(name))
    .map(([, value]) => value ?? "")
    .filter((value) => value.length >= 8)
    .sort((a, b) => b.length - a.length);
}

export type Redact = (text: string) => string;

/** Removes known secrets, anything shaped like a token, and the home folder path. */
export function createRedactor(env = process.env, home = homedir()): Redact {
  const secrets = secretValues(env);
  return (text) => {
    let clean = text;
    for (const secret of secrets) clean = clean.replaceAll(secret, "[removed]");
    for (const shape of TOKEN_SHAPES) clean = clean.replaceAll(shape, "[removed]");
    return clean.replaceAll(home, "~");
  };
}

/** Text from outside must not start new lines or move the cursor in a log or terminal. */
export function oneLine(text: string): string {
  return stripVTControlCharacters(text)
    .replaceAll(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim();
}

export function redactDeep(value: unknown, redact: Redact): unknown {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, redact));
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [redact(key), redactDeep(item, redact)]),
    );
  }
  return value;
}
