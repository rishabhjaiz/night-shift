import { ConfigError } from "./config.ts";

const PLACEHOLDERS = new Set(["OWNER/REPO", "PROJECT_KEY", "C0123456789"]);

/** Reads one YAML mapping. Every key must be asked for, so a typo is never ignored. */
export class Section {
  private readonly values: Record<string, unknown>;
  private readonly seen = new Set<string>();
  private readonly name: string;

  constructor(value: unknown, name: string) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new ConfigError(
        name ? `${name}: must be a section with settings` : "The file is empty",
      );
    }
    this.values = value as Record<string, unknown>;
    this.name = name;
  }

  has(key: string): boolean {
    return this.values[key] !== undefined && this.values[key] !== null;
  }

  private path(key: string): string {
    return this.name ? `${this.name}.${key}` : key;
  }

  private read(key: string): unknown {
    this.seen.add(key);
    return this.values[key] ?? undefined;
  }

  section(key: string): Section {
    return new Section(this.read(key), this.path(key));
  }

  text(key: string, pattern = /\S/, hint = "must be text"): string {
    const value = this.read(key);
    if (value === undefined) throw new ConfigError(`${this.path(key)}: is missing`);
    if (typeof value !== "string" || !pattern.test(value)) {
      throw new ConfigError(`${this.path(key)}: ${hint}`);
    }
    if (PLACEHOLDERS.has(value)) {
      throw new ConfigError(`${this.path(key)}: replace the example value "${value}"`);
    }
    return value;
  }

  list(key: string, allowed?: readonly string[]): string[] {
    const value = this.read(key) ?? [];
    if (!Array.isArray(value) || !value.every((v) => typeof v === "string" && v !== "")) {
      throw new ConfigError(`${this.path(key)}: must be a list of names`);
    }
    for (const item of value) {
      if (allowed && !allowed.includes(item)) {
        throw new ConfigError(`${this.path(key)}: "${item}" is not one of ${allowed.join(", ")}`);
      }
      if (!allowed && key !== "skip_paths" && item.includes(",")) {
        throw new ConfigError(`${this.path(key)}: "${item}" must not contain a comma`);
      }
    }
    return value;
  }

  choice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
    const value = this.read(key) ?? fallback;
    if (!allowed.includes(value as T)) {
      throw new ConfigError(`${this.path(key)}: must be one of ${allowed.join(", ")}`);
    }
    return value as T;
  }

  number(key: string, rule: { min: number; max: number; whole: boolean }): number {
    const value = this.read(key);
    const valid =
      typeof value === "number" &&
      value >= rule.min &&
      value <= rule.max &&
      (!rule.whole || Number.isInteger(value));
    if (!valid) {
      const kind = rule.whole ? "a whole number" : "a number";
      throw new ConfigError(`${this.path(key)}: must be ${kind} from ${rule.min} to ${rule.max}`);
    }
    return value;
  }

  end(): void {
    const unknown = Object.keys(this.values).find((key) => !this.seen.has(key));
    if (unknown !== undefined)
      throw new ConfigError(`${this.path(unknown)}: is not a known setting`);
  }
}
