import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeNight } from "./world.ts";

// Started by crash.test.ts, which kills this process while "Tirion" is in the middle of an edit.
const [baseUrl = "", runDir = "", origin = ""] = process.argv.slice(2);
let calls = 0;
await makeNight({
  baseUrl,
  runDir,
  origin,
  tests: (command, filesDir) =>
    filesDir?.includes("try-1") && command === "npm test"
      ? { ok: false, output: "first try is wrong" }
      : { ok: true, output: "" },
  tirion: async (task) => {
    task.beforeStart(`000000000000000${++calls}`);
    if (calls === 1) {
      writeFileSync(join(task.copy, "src/a.js"), "one\nfirst try\n");
      const base = { ok: true, problem: "", decision: null, session: null };
      return { ...base, usage: null };
    }
    writeFileSync(join(task.copy, "src/a.js"), "half an ed");
    process.send?.("editing");
    return new Promise(() => setInterval(() => {}, 1000));
  },
}).work();
