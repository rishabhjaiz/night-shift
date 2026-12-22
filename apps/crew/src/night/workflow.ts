import {
  type AgentWorkflowCheckpoint,
  type AgentWorkflowStreamEvent,
  agentStep,
  createOmega,
  defineWorkflow,
  inputStep,
  outputStep,
  type TraceSink,
  tool,
  toolStep,
  workflowEdge,
} from "@future-agi/omega-core";
import type { Models } from "../agents/models.ts";
import { createPlanner, readPlan } from "../agents/planner.ts";
import { createReviewer, readReview } from "../agents/reviewer.ts";
import type { Plan } from "../domain/plan.ts";

/** How one stage of one try ended. `number` tells a fresh result from one of an earlier try. */
export type Stage = {
  number: number;
  ok: boolean;
  /** False when another try by Tirion can't help. */
  retry: boolean;
  by: string;
  problem: string;
};

export type Pr = { number: number; url: string; sha: string };
export type Verdict = { passed: boolean; done: boolean; tries: number; feedback: string };
export type Ending = {
  outcome: "closed" | "merged" | "ready" | "fixed" | "needs-you" | "split";
  why: string;
  tries: number;
};

/** The work behind the steps. The workflow below only decides who is next. */
export interface JobSteps {
  planned(plan: Plan): void;
  fix(plan: Plan, number: number, feedback: string): Promise<Stage>;
  check(plan: Plan, number: number): Promise<Stage & { prompt: string }>;
  skeptic(plan: Plan, number: number): Promise<Stage>;
  publish(plan: Plan, number: number): Promise<Pr | null>;
  waitForGate(plan: Plan, number: number, pr: Pr | null): Promise<Stage>;
  refused(plan: Plan, stage: Stage): void;
  approved(plan: Plan, reason: string): void;
  finish(plan: Plan | null, verdict: Verdict | null, pr: Pr | null): Promise<Ending>;
}

export interface WorkflowDeps {
  models: Models;
  prompt: string;
  jobIds: string[];
  maxRepairTries: number;
  steps: JobSteps;
  trace?: TraceSink;
  checkpoint?: AgentWorkflowCheckpoint | null;
  saveCheckpoint?: (checkpoint: AgentWorkflowCheckpoint) => Promise<void>;
}

const MAX_ANSWERS = 3;
const ANY_OBJECT = { type: "object", additionalProperties: true };

type JobInput = { plan: Plan; attempt: Stage };

function createJobTools({ steps, jobIds, maxRepairTries }: WorkflowDeps) {
  const step = <Input>(name: string, description: string, execute: (input: Input) => unknown) =>
    tool({
      name,
      description,
      inputSchema: ANY_OBJECT,
      execute: async (input) => (await execute(input as Input)) as never,
    });

  return {
    checkPlan: step(
      "check_plan",
      "Check that the Planner's answer names one of the jobs.",
      ({ answer }: { answer?: unknown }) => {
        const plan = readPlan(answer, jobIds);
        if (plan) steps.planned(plan);
        const feedback = plan
          ? ""
          : "Your last answer was refused: job must be one of the ids above.";
        return { valid: plan !== null, goOn: plan?.action === "fix", plan, feedback };
      },
    ),
    fix: step(
      "fix",
      "Let Tirion change the code.",
      ({ plan, earlier }: { plan: Plan; earlier?: Verdict | null }) =>
        steps.fix(plan, (earlier?.tries ?? 0) + 1, earlier?.feedback ?? ""),
    ),
    check: step("check", "Check limits, tests and lint.", ({ plan, attempt }: JobInput) =>
      steps.check(plan, attempt.number),
    ),
    readReview: step(
      "read_review",
      "Read the Reviewer's answer.",
      ({ plan, attempt, answer }: JobInput & { answer?: unknown }) => {
        const review = readReview(answer);
        if (review?.approve) steps.approved(plan, review.reason);
        return {
          number: attempt.number,
          valid: review !== null,
          ok: review?.approve === true,
          // Without a usable answer nothing is wrong with the change, so Tirion can't repair it.
          retry: review !== null,
          by: "reviewer",
          problem: review?.reason ?? "The Reviewer gave no usable answer",
        };
      },
    ),
    skeptic: step("skeptic", "Try to prove the change wrong.", ({ plan, attempt }: JobInput) =>
      steps.skeptic(plan, attempt.number),
    ),
    publish: step("publish", "Open or update the draft pull request.", async (input: JobInput) => ({
      pr: await steps.publish(input.plan, input.attempt.number),
    })),
    gate: step(
      "gate",
      "Wait for CI and SonarQube.",
      ({ plan, attempt, pr }: JobInput & { pr?: Pr | null }) =>
        steps.waitForGate(plan, attempt.number, pr ?? null),
    ),
    judge: step(
      "judge",
      "Decide if the job passed, or if there is another try.",
      ({ plan, stages }: { plan: Plan; stages: Record<string, Stage | null | undefined> }) => {
        const number = stages.fix?.number ?? 0;
        const fresh = Object.values(stages).filter((stage) => stage?.number === number);
        const bad = fresh.find((stage) => stage && !stage.ok);
        const passed = !bad && stages.gate?.number === number;
        if (bad) steps.refused(plan, bad);
        return {
          passed,
          done: passed || !bad?.retry || number > maxRepairTries,
          tries: number,
          feedback: bad ? `${bad.by}: ${bad.problem}` : "",
        };
      },
    ),
    finish: step(
      "finish",
      "Merge if that is allowed, and write down how the job ended.",
      (input: { plan?: Plan | null; verdict?: Verdict | null; pr?: Pr | null }) =>
        steps.finish(input.plan ?? null, input.verdict ?? null, input.pr ?? null),
    ),
  };
}

function createJobWorkflow(deps: WorkflowDeps) {
  const planner = createPlanner(deps.models.strong.id);
  const reviewer = createReviewer(deps.models.fast.id);
  const tools = createJobTools(deps);
  const plan = "{{nodes.check-plan.content.plan}}";
  const attempt = "{{nodes.fix.content}}";
  const pr = "{{nodes.publish.content.pr}}";
  const good = { path: "output.content.ok", equals: true };

  /** To the next stage when this one passed, else straight to the judge. */
  const onlyIfOk = (source: string, target: string) => [
    workflowEdge(source, target, { kind: "branch", condition: good }),
    workflowEdge(source, "judge", { kind: "fallback" }),
  ];
  const again = (source: string, target: string, field: string, maxPasses: number) => ({
    id: `${target}-again`,
    source,
    target,
    loop: { until: { path: `output.content.${field}`, equals: true }, maxPasses },
  });

  const workflow = defineWorkflow({
    id: "nocturnal-workers-job",
    name: "Nocturnal Workers job",
    outputNodeId: "final",
    steps: [
      inputStep(),
      agentStep("planner", planner, {
        input: "{{input.prompt}}\n{{nodes.check-plan.content.feedback}}",
      }),
      toolStep("check-plan", tools.checkPlan, {
        arguments: { answer: "{{nodes.planner.content}}" },
      }),
      toolStep("fix", tools.fix, {
        arguments: { plan, earlier: "{{nodes.judge.content}}" },
      }),
      toolStep("check", tools.check, { arguments: { plan, attempt } }),
      agentStep("reviewer", reviewer, { input: "{{nodes.check.content.prompt}}" }),
      toolStep("read-review", tools.readReview, {
        arguments: { plan, attempt, answer: "{{nodes.reviewer.content}}" },
      }),
      toolStep("skeptic", tools.skeptic, { arguments: { plan, attempt } }),
      toolStep("publish", tools.publish, { arguments: { plan, attempt } }),
      toolStep("gate", tools.gate, { arguments: { plan, attempt, pr } }),
      toolStep("judge", tools.judge, {
        arguments: {
          plan,
          stages: {
            fix: attempt,
            check: "{{nodes.check.content}}",
            review: "{{nodes.read-review.content}}",
            skeptic: "{{nodes.skeptic.content}}",
            gate: "{{nodes.gate.content}}",
          },
        },
      }),
      toolStep("finish", tools.finish, {
        arguments: { plan, verdict: "{{nodes.judge.content}}", pr },
      }),
      outputStep("final", { inputFrom: "nodes.finish.content" }),
    ],
    edges: [
      workflowEdge("input", "planner"),
      workflowEdge("planner", "check-plan"),
      again("check-plan", "planner", "valid", MAX_ANSWERS),
      workflowEdge("check-plan", "fix", {
        kind: "branch",
        condition: { path: "output.content.goOn", equals: true },
      }),
      workflowEdge("check-plan", "finish", { kind: "fallback" }),
      ...onlyIfOk("fix", "check"),
      ...onlyIfOk("check", "reviewer"),
      workflowEdge("reviewer", "read-review"),
      again("read-review", "reviewer", "valid", MAX_ANSWERS),
      ...onlyIfOk("read-review", "skeptic"),
      ...onlyIfOk("skeptic", "publish"),
      workflowEdge("publish", "gate"),
      workflowEdge("gate", "judge"),
      again("judge", "fix", "done", deps.maxRepairTries + 1),
      workflowEdge("judge", "finish"),
      workflowEdge("finish", "final"),
    ],
  });
  return { workflow, agents: [planner, reviewer] };
}

/** One turn of the shift, from choosing a job to its end. Goes on from `checkpoint` if there is one. */
export async function runJob(deps: WorkflowDeps): Promise<Ending> {
  const { workflow, agents } = createJobWorkflow(deps);
  const app = createOmega({
    providers: [deps.models.strong, deps.models.fast],
    agents,
    // On by default. It would give every agent tools to call the others.
    askAgents: false,
    ...(deps.trace ? { trace: deps.trace } : {}),
  });
  const onEvent = async (event: AgentWorkflowStreamEvent) => {
    // Only a finished step with another one to come is a place to go on from.
    const reached = event.checkpoint;
    if (event.kind !== "workflow.checkpointed" || reached?.phase !== "after_superstep") return;
    if (reached.nextNodeIds.length > 0) await deps.saveCheckpoint?.(reached);
  };
  const input = { prompt: deps.prompt };
  const { checkpoint } = deps;
  const run = checkpoint
    ? await app.resumeWorkflow(workflow, input, { checkpoint, onEvent })
    : await app.runWorkflow(workflow, input, { onEvent });
  if (run.status === "succeeded") return run.output as unknown as Ending;
  const failed = run.steps.findLast((step) => step.status === "failed");
  throw new Error(`Step ${failed?.nodeId ?? "?"} failed: ${failed?.error ?? run.status}`);
}
