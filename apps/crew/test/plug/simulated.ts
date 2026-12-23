import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { NightState } from "../../src/domain/night.ts";
import { readEvents } from "../../src/storage/run-log.ts";
import { makeRepo } from "../helpers.ts";
import { World } from "../world.ts";

/** Where the plug can be pulled, in the order of a night. */
export const PLUGS: { step: string; name: string; request?: RegExp }[] = [
  { step: "planner", name: "The Planner is choosing a job" },
  { step: "tirion", name: "Tirion is in the middle of an edit" },
  { step: "checks", name: "The tests are running" },
  { step: "reviewer", name: "The Reviewer is reading the change" },
  { step: "skeptic", name: "The Skeptic is attacking the change" },
  // GitHub did its part of these, but the crew died before it heard the answer.
  { step: "pull request", name: "GitHub just opened the pull request", request: /POST .*\/pulls$/ },
  { step: "gate", name: "The crew waits for CI and SonarQube", request: /\/check-runs$/ },
  { step: "merge", name: "GitHub just merged the pull request", request: /PUT .*\/merge$/ },
  { step: "reporter", name: "The Reporter is writing the report" },
];

export interface Night {
  state: NightState;
  /** How often each step was started. */
  started: Record<string, number>;
  /** What Tirion found in the file, each time it started. */
  tirionSaw: string[];
  pullRequests: number;
  merges: number;
  slackMessages: number;
  /** What the crew says it went on with after the restart. */
  wentOnWith: string;
}

/** Plays a whole night, with GitHub, SonarQube, Slack, Tirion and the models all pretended. */
export async function playNight(plug?: (typeof PLUGS)[number]): Promise<Night> {
  const root = await mkdtemp(join(tmpdir(), "nocturnal-workers-plug-"));
  const world = new World();
  const server = createServer((request, response) => {
    void world.handle(new URL(request.url ?? "/", "http://localhost"), request, response);
  });
  try {
    await once(server.listen(0, "127.0.0.1"), "listening");
    const { port } = server.address() as AddressInfo;
    const runDir = join(root, "run");
    const callsFile = join(root, "calls.jsonl");
    const origin = makeRepo(root);
    const start = (step: string): ChildProcess => {
      const args = [`http://127.0.0.1:${port}`, runDir, origin, callsFile, step];
      const quiet = "--disable-warning=OMEGA_WORKFLOW_TOOL_JOURNAL_ABSENT";
      return spawn(process.execPath, [quiet, join(import.meta.dirname, "night.ts"), ...args], {
        stdio: ["ignore", "ignore", "inherit"],
      });
    };

    let from = 0;
    if (plug) {
      const crew = start(plug.request ? "" : plug.step);
      if (plug.request) {
        world.loseAnswerTo = plug.request;
        world.whenLost = () => crew.kill("SIGKILL");
      }
      const [, signal] = await once(crew, "exit");
      if (signal !== "SIGKILL") throw new Error(`The plug was never pulled: ${plug.name}`);
      from = readEvents(join(runDir, "events.jsonl")).length;
    }
    const [code] = await once(start(""), "exit");
    if (code !== 0) throw new Error(`The night broke${plug ? ` after: ${plug.name}` : ""}`);

    const calls = readFileSync(callsFile, "utf8")
      .trimEnd()
      .split("\n")
      .map((line) => JSON.parse(line) as { step: string; saw: string });
    const started: Record<string, number> = {};
    for (const { step } of calls) started[step] = (started[step] ?? 0) + 1;
    const asked = (what: RegExp) => world.requests.filter((request) => what.test(request)).length;
    const next = readEvents(join(runDir, "events.jsonl")).slice(from);
    const going = next.find((event) => event.type === "continue")?.message.match(/"(.+)"/)?.[1];
    return {
      state: JSON.parse(readFileSync(join(runDir, "state.json"), "utf8")) as NightState,
      started,
      tirionSaw: calls.filter(({ step }) => step === "tirion").map(({ saw }) => saw),
      pullRequests: asked(/POST .*\/pulls$/),
      merges: asked(/PUT .*\/merge$/),
      slackMessages: world.posts.length,
      wentOnWith: going ?? (plug?.step === "reporter" ? "the report" : "planner, from its start"),
    };
  } finally {
    server.closeAllConnections();
    server.close();
    await rm(root, { recursive: true, force: true });
  }
}

/** The steps that were started more often than in the night nobody touched. */
export const startedAgain = (night: Night, calm: Night): string[] =>
  Object.keys(night.started).filter(
    (step) => (night.started[step] ?? 0) > (calm.started[step] ?? 0),
  );

/** Everything that differs from the night nobody touched, but shouldn't. Empty means it passed. */
export function problemsOf(night: Night, calm: Night, step: string): string[] {
  const problems: string[] = [];
  const same = (what: string, is: unknown, should: unknown) => {
    const [a, b] = [JSON.stringify(is), JSON.stringify(should)];
    if (a !== b) problems.push(`${what}: ${a} instead of ${b}`);
  };
  const jobs = ({ state }: Night) =>
    state.jobs.map(({ paths, rule, outcome, tries }) => ({ paths, rule, outcome, tries }));
  same("jobs", jobs(night), jobs(calm));
  same("pull requests", night.pullRequests, calm.pullRequests);
  same("merges", night.merges, calm.merges);
  same("Slack messages", night.slackMessages, calm.slackMessages);
  same("restarts", night.state.restarts.length, 1);
  same("night is over", night.state.endedAt !== null, true);
  for (const [name, times] of Object.entries(calm.started)) {
    // Only the step that was cut off may start again, and only once.
    same(`${name} started`, night.started[name], times + (name === step ? 1 : 0));
  }
  const halfEdits = night.tirionSaw.filter((text) => text.includes("half"));
  same("half edits that Tirion found", halfEdits.length, 0);
  // Every start of Tirion is counted, so a crash can't reset the limit.
  same("counted Tirion runs", night.state.tirionRuns, night.started.tirion);
  return problems;
}
