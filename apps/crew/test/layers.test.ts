import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { test } from "node:test";

const SRC = join(import.meta.dirname, "../src");

/** What each folder may use. The picture of this is in README.md. */
const MAY_USE: Record<string, string[]> = {
  domain: [],
  platform: [],
  config: ["domain"],
  storage: ["domain", "platform"],
  integrations: ["domain", "platform", "config"],
  reporting: ["domain", "platform", "config"],
  agents: ["domain", "platform", "storage", "reporting"],
  night: ["domain", "platform", "config", "storage", "integrations", "reporting", "agents"],
  dashboard: ["domain", "platform", "config", "storage"],
  cli: [
    ...["domain", "platform", "config", "storage", "integrations", "reporting"],
    ...["night", "dashboard"],
  ],
};

/** Only these may talk to Omega. */
const USES_OMEGA = new Set(["agents", "night"]);

test("every folder only uses the layers below it", () => {
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((file) =>
    file.endsWith(".ts"),
  );
  assert.ok(files.length > 30);
  const wrong: string[] = [];
  for (const file of files) {
    const [layer = ""] = file.split(sep);
    const allowed = MAY_USE[layer];
    if (!allowed) wrong.push(`${file} is in no known layer`);
    const source = readFileSync(join(SRC, file), "utf8");
    for (const [, name = ""] of source.matchAll(/(?:from|import) "([^"]+)"/g)) {
      const target = name.startsWith(".")
        ? relative(SRC, join(SRC, file, "..", name)).split(sep)[0]
        : layer;
      const isOmega = name.startsWith("@future-agi/");
      if (target !== layer && !allowed?.includes(target ?? "")) wrong.push(`${file} uses ${name}`);
      if (isOmega && !USES_OMEGA.has(layer)) wrong.push(`${file} uses ${name}`);
    }
  }
  assert.deepEqual(wrong, []);
});
