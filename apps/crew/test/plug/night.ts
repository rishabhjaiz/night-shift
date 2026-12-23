import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeModels, LOOKS_RIGHT, makeNight } from "../world.ts";

/*
 * One night in a process of its own, started by simulated.ts. When it gets to the step `plug`, the
 * process dies at once with SIGKILL: nothing is cleaned up, exactly like a power cut.
 */
const [baseUrl = "", runDir = "", origin = "", callsFile = "", plug = ""] = process.argv.slice(2);

function reached(step: string, saw = ""): void {
  appendFileSync(callsFile, `${JSON.stringify({ step, saw })}\n`);
  if (step === plug) process.kill(process.pid, "SIGKILL");
}

await makeNight({
  baseUrl,
  runDir,
  origin,
  models: fakeModels({
    plan: ([job = ""]) => {
      reached("planner");
      return { job, action: "fix" };
    },
    review: () => {
      reached("reviewer");
      return { approve: true, reason: "In scope" };
    },
    skeptic: () => {
      reached("skeptic");
      return LOOKS_RIGHT;
    },
    report: () => {
      reached("reporter");
      return JSON.stringify({
        headline: "A calm night.",
        best_catch: "None.",
        went_wrong: "None.",
      });
    },
  }),
  tests: (command, filesDir) => {
    // Without files these are the tests on the untouched code, before the night starts.
    if (filesDir && command === "npm test") reached("checks");
    return { ok: true, output: "" };
  },
  work: (copy) => {
    const file = join(copy, "src/a.js");
    const saw = readFileSync(file, "utf8");
    writeFileSync(file, "half an ed");
    reached("tirion", saw);
    writeFileSync(file, "one\nfixed\n");
    return {};
  },
}).work();
process.exit(0);
