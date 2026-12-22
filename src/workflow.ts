import {
  type AgentWorkflowCheckpoint,
  type AgentWorkflowStreamEvent,
  agentStep,
  createOmega,
  defineWorkflow,
  inputStep,
  type ModelProvider,
  outputStep,
  type TraceEvent,
  tool,
  toolStep,
  workflowEdge,
} from "@future-agi/omega-core";
import type { Job } from "./jobs.ts";
import { createPlanner, type Plan, readPlan } from "./planner.ts";

export type FixTry = {
  number: number;
  /** False when Tirion itself failed. Its change is then not even checked. */
  ok: boolean;
  problem: string;
};

export type Verdict = {
  done: boolean;
  passed: boolean;
  tries: number;
  feedback: string;
};

export type JobResult = {
  job: string;
  result: "fixed" | "needs-you";
  why: string;
  tries: number;
};

export interface JobSteps {
  /** One Tirion run. `feedback` says why the last try was refused. */
  fix(plan: Plan, number: number, feedback: string): Promise<FixTry>;
  /** Plain code: size limits, tests and lint. An empty list means that all passed. */
  check(plan: Plan, number: number): Promise<string[]>;
}

export interface WorkflowDeps {
  provider: ModelProvider;
  candidates: Job[];
  prompt: string;
  maxRepairTries: number;
  steps: JobSteps;
  onPlan(plan: Plan): void;
  trace?: (event: TraceEvent) => Promise<void>;
  saveCheckpoint?: (checkpoint: AgentWorkflowCheckpoint) => Promise<void>;
}

const MAX_PLAN_TRIES = 3;
const ANY_OBJECT = { type: "object", additionalProperties: true };

/** One turn of the shift: the Planner picks a job, Tirion fixes it, and code decides if it passed. */
export async function runJob(deps: WorkflowDeps): Promise<JobResult> {
  const { candidates, steps, maxRepairTries } = deps;
  const jobIds = candidates.map((job) => job.id);
  const planner = createPlanner(deps.provider.id);

  const checkPlan = tool({
    name: "check_plan",
    description: "Check that the Planner's answer names one of the jobs.",
    inputSchema: ANY_OBJECT,
    execute: async ({ answer }: { answer?: unknown }) => {
      const plan = readPlan(answer, jobIds);
      if (plan) deps.onPlan(plan);
      return {
        valid: plan !== null,
        goOn: plan?.action === "fix",
        plan,
        feedback: plan ? "" : "Your last answer was refused: job must be one of the ids above.",
      };
    },
  });
  const fix = tool({
    name: "fix",
    description: "Let Tirion change the code.",
    inputSchema: ANY_OBJECT,
    execute: async ({ plan, earlier }: { plan: Plan; earlier?: Verdict | null }) =>
      steps.fix(plan, (earlier?.tries ?? 0) + 1, earlier?.feedback ?? ""),
  });
  const check = tool({
    name: "check",
    description: "Check the change and decide if there is another try.",
    inputSchema: ANY_OBJECT,
    execute: async ({ plan, attempt }: { plan: Plan; attempt: FixTry }): Promise<Verdict> => {
      const problems = attempt.ok
        ? await steps.check(plan, attempt.number)
        : [`Tirion did not finish: ${attempt.problem}`];
      const passed = problems.length === 0;
      return {
        passed,
        done: passed || attempt.number > maxRepairTries,
        tries: attempt.number,
        feedback: problems.join("\n"),
      };
    },
  });
  const decide = tool({
    name: "decide",
    description: "Write down how the job ended.",
    inputSchema: ANY_OBJECT,
    execute: async (input: { plan?: Plan | null; verdict?: Verdict | null }) =>
      decideResult(input.plan ?? null, input.verdict ?? null, jobIds[0] ?? ""),
  });

  const workflow = defineWorkflow({
    id: "debt-crew-job",
    name: "Debt Crew job",
    outputNodeId: "final",
    steps: [
      inputStep(),
      agentStep("planner", planner, {
        input: "{{input.prompt}}\n{{nodes.check-plan.content.feedback}}",
      }),
      toolStep("check-plan", checkPlan, { arguments: { answer: "{{nodes.planner.content}}" } }),
      toolStep("fix", fix, {
        arguments: {
          plan: "{{nodes.check-plan.content.plan}}",
          earlier: "{{nodes.check.content}}",
        },
      }),
      toolStep("check", check, {
        arguments: {
          plan: "{{nodes.check-plan.content.plan}}",
          attempt: "{{nodes.fix.content}}",
        },
      }),
      toolStep("decide", decide, {
        arguments: {
          plan: "{{nodes.check-plan.content.plan}}",
          verdict: "{{nodes.check.content}}",
        },
      }),
      outputStep("final", { inputFrom: "nodes.decide.content" }),
    ],
    edges: [
      workflowEdge("input", "planner"),
      workflowEdge("planner", "check-plan"),
      {
        id: "plan-again",
        source: "check-plan",
        target: "planner",
        loop: { until: { path: "output.content.valid", equals: true }, maxPasses: MAX_PLAN_TRIES },
      },
      workflowEdge("check-plan", "fix", {
        kind: "branch",
        condition: { path: "output.content.goOn", equals: true },
      }),
      workflowEdge("check-plan", "decide", { kind: "fallback" }),
      workflowEdge("fix", "check"),
      {
        id: "fix-again",
        source: "check",
        target: "fix",
        loop: {
          until: { path: "output.content.done", equals: true },
          maxPasses: maxRepairTries + 1,
        },
      },
      workflowEdge("check", "decide"),
      workflowEdge("decide", "final"),
    ],
  });

  const { trace } = deps;
  const app = createOmega({
    providers: [deps.provider],
    agents: [planner],
    // On by default. It would give every agent tools to call the others.
    askAgents: false,
    ...(trace ? { trace: { record: trace } } : {}),
  });
  const run = await app.runWorkflow(
    workflow,
    { prompt: deps.prompt },
    {
      onEvent: async (event: AgentWorkflowStreamEvent) => {
        if (event.kind === "workflow.checkpointed" && event.checkpoint) {
          await deps.saveCheckpoint?.(event.checkpoint);
        }
      },
    },
  );
  if (run.status === "succeeded") return run.output as unknown as JobResult;
  const failed = run.steps.findLast((step) => step.status === "failed");
  throw new Error(`Step ${failed?.nodeId ?? "?"} failed: ${failed?.error ?? run.status}`);
}

function decideResult(plan: Plan | null, verdict: Verdict | null, firstJob: string): JobResult {
  if (!plan) {
    const why = `The Planner gave no usable answer in ${MAX_PLAN_TRIES} tries`;
    return { job: firstJob, result: "needs-you", why, tries: 0 };
  }
  if (plan.action === "leave" || !verdict) {
    return { job: plan.job, result: "needs-you", why: plan.why, tries: 0 };
  }
  return {
    job: plan.job,
    result: verdict.passed ? "fixed" : "needs-you",
    why: verdict.passed
      ? plan.why
      : `Still failing after ${verdict.tries} tries: ${verdict.feedback}`,
    tries: verdict.tries,
  };
}
