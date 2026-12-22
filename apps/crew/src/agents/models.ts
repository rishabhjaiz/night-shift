import {
  createProviderFromModel,
  createSpendBudgetedModelProvider,
  createSpendBudgetLedger,
  type ModelProvider,
  type OmegaModelPrice,
  OmegaSpendBudgetExceededError,
} from "@future-agi/omega-core";
import type { StateFile } from "../storage/state-file.ts";

/** Dollars per million tokens, from Anthropic's price page on 2026-12-22. */
const PRICES: Record<string, OmegaModelPrice> = {
  "anthropic:claude-haiku-5-5": {
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.5,
    cacheReadPerMillionUsd: 0.01,
  },
  "anthropic:claude-sonnet-5-6": {
    inputPerMillionUsd: 2,
    outputPerMillionUsd: 10,
    cacheReadPerMillionUsd: 0.1,
    cacheWritePerMillionUsd: 2.5,
  },
};

/** Haiku costs five times as much above 100,000 tokens. Characters are more than tokens, so this is safe. */
const MAX_PROMPT_CHARACTERS = 100_000;

/** Thinking included. Omega's own default is so small that it cuts real answers off. */
export const MAX_ANSWER_TOKENS = 12_000;

export interface Models {
  /** Plans, and doubts. */
  strong: ModelProvider;
  /** Reviews, and writes the report. */
  fast: ModelProvider;
}

export function realModels(): Models {
  const create = (model: string) =>
    createProviderFromModel(model, { providerDefaults: false, totalTimeoutMs: 300_000 });
  return {
    strong: create("anthropic:claude-sonnet-5-6"),
    fast: create("anthropic:claude-haiku-5-5"),
  };
}

export type Trouble = "budget" | "model";

/**
 * Puts both models under one spending limit. The amount is saved before and after every call, so a
 * restart goes on from what was really spent.
 */
export function budgetModels(
  models: Models,
  maxUsd: number,
  state: StateFile,
  onTrouble: (kind: Trouble, message: string) => void,
  prices = PRICES,
): Models {
  let agent = "other";
  const ledger = createSpendBudgetLedger({
    policy: {
      maxRunUsd: maxUsd,
      priceTable: prices,
      mode: "block",
      reserveOutputTokens: MAX_ANSWER_TOKENS,
    },
    initialSpend: state.value.spend,
    onReserve: ({ reservedSpend }) => {
      const saved = state.value.spend;
      state.update((s) => {
        s.spend = { ...saved, usd: saved.usd + reservedSpend.usd };
      });
    },
    onSettle: ({ chargedSpend, spend }) => {
      state.update((s) => {
        s.spend = spend;
        s.usdByAgent[agent] = (s.usdByAgent[agent] ?? 0) + chargedSpend.usd;
        const job = s.jobs.findLast((item) => item.outcome === null);
        if (job) job.omegaUsd += chargedSpend.usd;
      });
    },
  });
  const wrap = (provider: ModelProvider): ModelProvider => {
    const budgeted = createSpendBudgetedModelProvider(provider, ledger);
    const generate: ModelProvider["generate"] = async (request) => {
      agent = request.agent.id;
      if (JSON.stringify(request.messages).length > MAX_PROMPT_CHARACTERS) {
        throw new Error("The prompt is too long for this crew");
      }
      try {
        return await budgeted.generate(request);
      } catch (error) {
        const spent = error instanceof OmegaSpendBudgetExceededError && error.dimension === "usd";
        const kind = spent ? "budget" : "model";
        onTrouble(kind, (error as Error).message);
        throw error;
      }
    };
    // Omega may stream instead, which would go around the code above. Without a stream it can't.
    return new Proxy(budgeted, {
      get(target, name) {
        if (name === "generate") return generate;
        if (name === "stream") return undefined;
        const value: unknown = Reflect.get(target, name, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
      has: (target, name) => name !== "stream" && Reflect.has(target, name),
    });
  };
  return { strong: wrap(models.strong), fast: wrap(models.fast) };
}
