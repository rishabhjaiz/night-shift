import { readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { TestContext } from "node:test";
import type { ModelProvider } from "@future-agi/omega-core";
import type { Config } from "../src/config/config.ts";
import type { TestResult } from "../src/integrations/docker.ts";
import { GitHub } from "../src/integrations/github.ts";
import { SlackClient } from "../src/integrations/slack.ts";
import { SonarClient } from "../src/integrations/sonar.ts";
import type { TirionRun } from "../src/integrations/tirion.ts";
import { Shift, type ShiftDeps } from "../src/night/shift.ts";
import { createRedactor } from "../src/platform/redact.ts";
import { fakeServer, testConfig } from "./helpers.ts";

interface FakePr {
  number: number;
  title: string;
  body: string;
  branch: string;
  draft: boolean;
  mergeSha: string | null;
  closed?: boolean;
}

/** A GitHub, a SonarQube and a Slack in one server. What the crew does to them can be read afterwards. */
export class World {
  issues = [
    { key: "k0", path: "package.json", rule: "javascript:S9" },
    { key: "k1", path: "src/a.js", rule: "javascript:S1" },
    { key: "k2", path: "src/a.js", rule: "javascript:S2" },
  ];
  closed = new Set<string>();
  prs: FakePr[] = [];
  branches = new Map<string, string>();
  /** Files of every commit, by commit. */
  commits = new Map<string, unknown>();
  mainSha = "base";
  posts: { text: string; blocks: object[]; thread_ts?: string }[] = [];
  requests: string[] = [];
  /** Changed by tests. */
  ci: (sha: string) => "success" | "failure" = () => "success";
  gate: (prNumber: number, sha: string) => "OK" | "ERROR" = () => "OK";
  mainGate = "OK";
  /** New lines and copied ones, of `main` and of every pull request. */
  mainLines = { lines: 90, copied: 0 };
  prLines = (_prNumber: number) => ({ lines: 8, copied: 0 });
  copyLimit: string | null = "3";
  ciOnMain = true;
  closesIssues = true;
  slackDown = false;
  /** The next request like this does its work, but the answer gets lost. */
  loseAnswerTo: RegExp | null = null;
  whenLost = () => {};
  private count = 0;

  readonly handle = async (url: URL, request: IncomingMessage, response: ServerResponse) => {
    let text = "";
    for await (const chunk of request) text += chunk;
    const json =
      request.headers["content-type"]?.includes("json") || url.pathname.includes("/repos/");
    const body = text && (json || text.startsWith("{")) ? JSON.parse(text) : {};
    const what = `${request.method} ${url.pathname}`;
    this.requests.push(what);
    const result = this.slack(what, body) ?? this.sonar(url) ?? this.github(what, url, body);
    if (this.loseAnswerTo?.test(what)) {
      this.loseAnswerTo = null;
      this.whenLost();
      request.socket.destroy();
      return;
    }
    response.statusCode = result ? 200 : 404;
    response.end(JSON.stringify(result ?? { message: "Not Found" }));
  };

  private slack(what: string, body: (typeof this.posts)[number]) {
    if (what !== "POST /chat.postMessage") return null;
    if (this.slackDown) return { ok: false, error: "service_unavailable" };
    this.posts.push(body);
    return { ok: true, ts: `ts-${this.posts.length}` };
  }

  private sonar(url: URL): object | null {
    const query = url.searchParams;
    const show = (issue: (typeof this.issues)[number]) => ({
      key: issue.key,
      rule: issue.rule,
      component: `me_app:${issue.path}`,
      line: 1,
      message: "Fix this",
      status: this.closed.has(issue.key) ? "CLOSED" : "OPEN",
      impacts: [{ severity: "HIGH" }],
    });
    switch (url.pathname) {
      case "/api/issues/search": {
        const keys = query.get("issues")?.split(",");
        let found = this.issues.filter((i) =>
          keys ? keys.includes(i.key) : !this.closed.has(i.key),
        );
        if (query.has("pullRequest")) {
          const pr = this.prs.find((item) => String(item.number) === query.get("pullRequest"));
          const bad = pr && this.gate(pr.number, this.branches.get(pr.branch) ?? "") === "ERROR";
          found = bad ? found.slice(0, 1) : [];
        }
        return { total: found.length, issues: found.map(show) };
      }
      case "/api/components/show":
        return { component: { organization: "me" } };
      case "/api/rules/show":
        return { rule: { name: "Rule", htmlDesc: "<p>Why</p>" } };
      case "/api/project_branches/list":
        return {
          branches: [
            {
              isMain: true,
              commit: { sha: this.mainSha },
              status: { qualityGateStatus: this.mainGate },
            },
          ],
        };
      case "/api/project_pull_requests/list":
        return {
          pullRequests: this.prs.map((pr) => {
            const sha = this.branches.get(pr.branch) ?? "";
            const status = { qualityGateStatus: this.gate(pr.number, sha) };
            return { key: String(pr.number), commit: { sha }, status };
          }),
        };
      case "/api/qualitygates/project_status": {
        const failed = {
          status: "ERROR",
          metricKey: "new_bugs",
          actualValue: "1",
          errorThreshold: "0",
        };
        // As SonarQube does it for a small change: the copies are over the limit, and still "OK".
        const copies = {
          status: "OK",
          metricKey: "new_duplicated_lines_density",
          actualValue: "100.0",
          errorThreshold: this.copyLimit,
        };
        return { projectStatus: { conditions: this.copyLimit ? [failed, copies] : [failed] } };
      }
      case "/api/measures/component": {
        const number = query.get("pullRequest");
        const { lines, copied } = number ? this.prLines(Number(number)) : this.mainLines;
        const show = (metric: string, value: number) => ({
          metric,
          periods: [{ index: 1, value: String(value) }],
        });
        const measures = [show("new_lines", lines), show("new_duplicated_lines", copied)];
        return { component: { measures } };
      }
      default:
        return null;
    }
  }

  private show(pr: FakePr) {
    return {
      number: pr.number,
      body: pr.body,
      html_url: `https://github.test/me/app/pull/${pr.number}`,
      node_id: `node-${pr.number}`,
      draft: pr.draft,
      state: pr.mergeSha || pr.closed ? "closed" : "open",
      merged_at: pr.mergeSha ? "2026-12-23T00:00:00Z" : null,
      merge_commit_sha: pr.mergeSha,
      head: { sha: this.branches.get(pr.branch), ref: pr.branch },
    };
  }

  // biome-ignore lint/suspicious/noExplicitAny: the bodies of many different requests
  private github(what: string, url: URL, body: any): object | null {
    const path = what.replace("/repos/me/app", "");
    const number = Number(path.match(/\/pulls\/(\d+)/)?.[1]);
    const pr = this.prs.find((item) => item.number === number);
    if (path === "GET ") return { default_branch: "main", permissions: { push: true } };
    if (path.startsWith("GET /git/commits/")) return { tree: { sha: "tree" } };
    if (path === "POST /git/blobs" || path === "POST /git/trees")
      return { sha: `x${++this.count}` };
    if (path === "POST /git/commits") {
      const sha = `commit${++this.count}`;
      this.commits.set(sha, body);
      return { sha };
    }
    if (path.startsWith("PATCH /git/refs/heads/")) {
      const name = path.slice("PATCH /git/refs/heads/".length);
      if (!this.branches.has(name)) return null;
      this.branches.set(name, body.sha);
      return {};
    }
    if (path === "POST /git/refs") {
      this.branches.set(body.ref.replace("refs/heads/", ""), body.sha);
      return {};
    }
    if (path === "GET /pulls") {
      const head = url.searchParams.get("head")?.replace("me:", "");
      const open = url.searchParams.get("state") === "open";
      return this.prs
        .filter(
          (item) =>
            (head ? item.branch === head : true) && !(open && (item.mergeSha || item.closed)),
        )
        .map((item) => this.show(item));
    }
    if (path === "POST /pulls") {
      const { title, body: text, head: branch, draft } = body;
      const made = {
        number: this.prs.length + 1,
        title,
        body: text,
        branch,
        draft,
        mergeSha: null,
      };
      this.prs.push(made);
      return this.show(made);
    }
    if (what === "POST /graphql") return { data: {} };
    if (path.includes("/check-runs")) {
      const sha = path.split("/")[2] ?? "";
      if (sha.startsWith("merge") && !this.ciOnMain) return { check_runs: [] };
      const run = { id: 7, name: "test", status: "completed", app: { slug: "github-actions" } };
      return { check_runs: [{ ...run, conclusion: this.ci(sha) }] };
    }
    if (path.startsWith("GET /compare/")) return { status: "behind" };
    if (!pr) return null;
    if (path.startsWith("PATCH")) {
      if (body.state === "closed") pr.closed = true;
      else pr.body = body.body;
    }
    if (path.startsWith("PUT")) {
      if (body.sha !== this.branches.get(pr.branch)) return null;
      pr.mergeSha = `merge${pr.number}`;
      this.mainSha = pr.mergeSha;
      const { lines, copied } = this.prLines(pr.number);
      this.mainLines.lines += lines;
      this.mainLines.copied += copied;
      const fixed = this.issues.filter((i) => pr.body.includes(`open=${i.key})`));
      for (const { key } of this.closesIssues ? fixed : []) this.closed.add(key);
      return { sha: pr.mergeSha };
    }
    return this.show(pr);
  }
}

export async function startWorld(t: TestContext): Promise<{ world: World; baseUrl: string }> {
  const world = new World();
  const baseUrl = await fakeServer(t, (...args) => void world.handle(...args));
  return { world, baseUrl };
}

export interface Answers {
  /** Picks the Planner's answer from the job ids it was shown. */
  plan?: (ids: string[], call: number) => { job: string; action: string } | string;
  review?: (call: number, prompt: string) => { approve: boolean; reason: string } | string;
  skeptic?: (call: number, prompt: string) => string;
  report?: () => string;
}

/** The answer size of every call. */
export const answerLimits: (number | undefined)[] = [];

export const LOOKS_RIGHT = "VERDICT: CORRECT";

export function fakeModels(answers: Answers = {}, calls: string[] = []) {
  const provider = (id: string): ModelProvider => ({
    id,
    supports: ["text"],
    honorsMaxOutputTokens: true,
    hardBudget: { estimateInputTokens: () => 1000 },
    async generate(request) {
      const { id: agentId } = request.agent;
      const prompt = JSON.stringify(request.messages);
      calls.push(agentId);
      answerLimits.push(request.maxOutputTokens);
      const call = calls.filter((name) => name === agentId).length;
      const usage = { inputTokens: 1000, outputTokens: 100, totalTokens: 1100 };
      const say = (value: unknown) => ({
        content: typeof value === "string" ? value : JSON.stringify(value),
        usage,
      });
      if (agentId === "planner") {
        const ids = [...new Set(prompt.match(/s\d+-[0-9a-f]{8}/g) ?? [])];
        const pick = answers.plan ?? (([job = ""]) => ({ job, action: "fix" }));
        const plan = pick(ids, call);
        if (typeof plan === "string") return say(plan);
        return say({ ...plan, why: "It helps", change: "Change it", must_stay_the_same: "All" });
      }
      if (agentId === "reviewer") {
        return say(answers.review?.(call, prompt) ?? { approve: true, reason: "In scope" });
      }
      if (agentId === "skeptic") return say(answers.skeptic?.(call, prompt) ?? LOOKS_RIGHT);
      const words = { headline: "A calm night.", best_catch: "None.", went_wrong: "Nothing." };
      return say(answers.report?.() ?? words);
    },
  });
  return {
    strong: provider("anthropic:claude-sonnet-5-6"),
    fast: provider("anthropic:claude-haiku-5-5"),
  };
}

export interface NightOptions {
  baseUrl: string;
  runDir: string;
  origin: string;
  local?: boolean;
  config?: (config: Config) => void;
  models?: ShiftDeps["models"];
  tirion?: ShiftDeps["tirion"];
  tests?: (command: string, filesDir: string | null) => TestResult;
  work?: (copy: string, call: number) => Partial<TirionRun>;
  tasks?: string[];
}

const fixIt = (copy: string, call: number) => {
  writeFileSync(join(copy, "src/a.js"), `one\nfixed ${call}\n`);
  return {};
};

export function makeNight(options: NightOptions): Shift {
  const { baseUrl, runDir, origin, local = false, tasks = [] } = options;
  const config = testConfig();
  config.merge = "when_green";
  config.slack = { channel: "C0123456780" };
  options.config?.(config);
  return new Shift({
    config,
    runDir,
    models: options.models ?? fakeModels(),
    sonar: new SonarClient("token", { baseUrl }),
    github: local ? null : new GitHub("token", "me/app", { baseUrl, retryMs: 1 }),
    slack: local ? null : new SlackClient("token", config.slack?.channel ?? "", baseUrl),
    redact: createRedactor({}, "/nowhere"),
    cloneUrl: `file://${origin}`,
    gateTimes: { pollMs: 1, startMs: 50, limitMs: 400, mainStartMs: 20 },
    pauses: { outage: [1, 1], error: [1] },
    sandbox: {
      test: async (command, filesDir) =>
        options.tests?.(command, filesDir) ?? { ok: true, output: "" },
    },
    tirion:
      options.tirion ??
      (async (task) => {
        task.beforeStart("0123456789abcdef");
        tasks.push(readFileSync(task.taskFile, "utf8"));
        const base = { ok: true, problem: "", decision: null, session: '{"events":[]}' };
        const usage = { inputTokens: 1, outputTokens: 1, estimatedUsd: 0.1 };
        return { ...base, usage, ...(options.work ?? fixIt)(task.copy, tasks.length) };
      }),
  });
}
