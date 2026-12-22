import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { type Redact, redactDeep } from "./redact.ts";

/** Writes run files without secrets, and in one move so that a crash leaves no half file. */
export class SafeFiles {
  private readonly redact: Redact;

  constructor(redact: Redact) {
    this.redact = redact;
  }

  text(file: string, content: string): void {
    writeFileSync(`${file}.tmp`, this.redact(content));
    renameSync(`${file}.tmp`, file);
  }

  json(file: string, value: unknown): void {
    this.text(file, `${JSON.stringify(redactDeep(value, this.redact), null, 2)}\n`);
  }
}

/** Null when the file isn't there. */
export function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
