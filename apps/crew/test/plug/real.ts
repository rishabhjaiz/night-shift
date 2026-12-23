import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import type { NightState } from "../../src/domain/night.ts";
import { createRedactor } from "../../src/platform/redact.ts";
import { readJson } from "../../src/storage/files.ts";
import { readEvents } from "../../src/storage/run-log.ts";
import { table } from "./table.ts";

/*
 * Pulls the plug on a real night: real agents, real Tirion, real tests in Docker. The crew's process
 * is killed with SIGKILL at each moment below, then started again with --resume. This file only
 * watches the night's files. It never changes them, and the crew doesn't know about it.
 */

type Event = ReturnType<typeof readEvents>[number];
type Look = { state: NightState; fresh: Event[] };
/** When to pull it: once `now` is true, and `after` more milliseconds. */
type Moment = { name: string; after: number; night?: true; now: (look: Look) => boolean };

const step = ({ state }: Look) => state.jobs.findLast((job) => job.outcome === null)?.step ?? "";
const happened = ({ fresh }: Look, agent: string, type: string) =>
  fresh.some((event) => event.agent === agent && event.type === type);

const MOMENTS: Moment[] = [
  {
    name: "The Planner is choosing a job",
    after: 500,
    now: (look) => look.state.turnActive && step(look) === "",
  },
  {
    name: "Tirion is changing the code",
    after: 5000,
    now: (look) => happened(look, "tirion", "start"),
  },
  {
    name: "The tests are running in Docker",
    after: 20_000,
    now: (look) => step(look) === "checks" && !happened(look, "checks", "checks"),
  },
  {
    name: "The Reviewer is reading the change",
    after: 300,
    now: (look) => happened(look, "checks", "checks"),
  },
  {
    name: "The Skeptic is attacking the change",
    after: 300,
    now: (look) => happened(look, "reviewer", "approved"),
  },
  {
    name: "The pull request waits for CI and SonarQube",
    after: 20_000,
    night: true,
    now: (look) => step(look) === "waiting for CI and SonarQube",
  },
];

const { values } = parseArgs({
  options: {
    // Without it nothing leaves this computer.
    night: { type: "boolean", default: false },
  },
});

const folders = () => (existsSync("runs") ? readdirSync("runs") : []);
const before = new Set(folders());
const clock = (time: number) => new Date(time).toLocaleTimeString("en-GB");

/** Only fixed options, so nothing typed by a person is handed to another program. */
function startCrew(option?: "--one" | "--resume") {
  const quiet = "--disable-warning=OMEGA_WORKFLOW_TOOL_JOURNAL_ABSENT";
  const main = resolve(import.meta.dirname, "../../src/cli/main.ts");
  const args = ["--env-file-if-exists=.env", quiet, main, ...(option ? [option] : [])];
  const crew = spawn(process.execPath, args, { stdio: "inherit" });
  let over = false;
  const ended = once(crew, "exit").then(([code]) => {
    over = true;
    return code as number | null;
  });
  return { crew, ended, isOver: () => over };
}

let runDir = "";
let seen = 0;

function look(): Look | null {
  if (!runDir) {
    const [name] = folders().filter((folder) => !before.has(folder));
    if (!name) return null;
    runDir = resolve("runs", name);
  }
  const state = readJson<NightState>(join(runDir, "state.json"));
  return state && { state, fresh: readEvents(join(runDir, "events.jsonl")).slice(seen) };
}

const pulls: { name: string; at: number; from: number }[] = [];
const left = MOMENTS.filter((moment) => values.night || !moment.night);
let current = startCrew(values.night ? undefined : "--one");

while (!current.isOver()) {
  await sleep(100);
  const now = look();
  const index = now ? left.findIndex((moment) => moment.now(now)) : -1;
  if (index < 0) continue;
  const [moment] = left.splice(index, 1);
  if (!moment) continue;
  await sleep(moment.after);
  if (current.isOver()) break;
  current.crew.kill("SIGKILL");
  await current.ended;
  const at = Date.now();
  console.log(`\n⚡ ${clock(at)} Pulled the plug: ${moment.name}\n`);
  seen = readEvents(join(runDir, "events.jsonl")).length;
  pulls.push({ name: moment.name, at, from: seen });
  await sleep(2000);
  current = startCrew("--resume");
}

const code = await current.ended;
const state = runDir ? readJson<NightState>(join(runDir, "state.json")) : null;
if (!state) throw new Error("The night never started. Is everything in README.md set up?");
const events = readEvents(join(runDir, "events.jsonl"));

const rows = pulls.map(({ name, at, from }) => {
  const next = events.slice(from);
  const back = next.find((event) => event.type === "restart");
  if (!back) return [name, clock(at), "it did not come back", ""];
  const going = next.find((event) => event.type === "continue");
  const goesOn = going?.message.match(/"(.+)"/)?.[1] ?? "planner, from its start";
  return [name, clock(at), goesOn, `${((Date.parse(back.time) - at) / 1000).toFixed(1)} s`];
});
const finished = code === 0 && state.endedAt !== null;
const tried = state.jobs.filter((job) => job.tries > 0);
const opened = events.filter((event) => event.agent === "crew" && event.type === "pr").length;
const lines = [
  "# Pull the plug, on a real night",
  "",
  `The crew was killed with SIGKILL ${pulls.length} times, and started again with --resume.`,
  "",
  table(["Plug pulled while", "At", "Went on with step", "Back at work after"], rows),
  "",
  `- The night ${finished ? "finished by itself" : "did NOT finish"}: ${state.stopReason}`,
  `- Restarts written in the night's own state: ${state.restarts.length}`,
  `- Jobs given to Tirion: ${tried.length} (${tried.map((job) => job.outcome).join(", ")})`,
  `- Tirion runs started, cut-off ones too: ${state.tirionRuns}`,
  `- Pull requests opened: ${opened}`,
  `- Omega: $${state.spend.usd.toFixed(2)}, with cut-off calls at their highest possible price`,
  ...left.map((moment) => `- Not reached: ${moment.name}`),
  "",
];
const text = createRedactor()(lines.join("\n"));
writeFileSync(join(runDir, "plug-test.md"), text);
console.log(`\n${text}`);
const recovered = pulls.length > 0 && state.restarts.length === pulls.length;
process.exitCode = finished && recovered ? 0 : 1;
