import { isSavingsCategory } from "@/lib/constants/category-types";
import { getCategoryOverageAmount } from "@/lib/budget/category-progress-label";

export type TransferCategory = {
  id: string;
  name: string;
  budgeted: number;
  spent: number;
  type?: string | null;
};

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getCategoryRemaining(category: TransferCategory): number {
  return roundMoney(Math.max(0, category.budgeted - category.spent));
}

/**
 * Non-savings categories with leftover budget that can fund an overage transfer.
 */
export function listOverageTransferSources(params: {
  categories: TransferCategory[];
  targetId: string;
}): TransferCategory[] {
  return params.categories.filter((cat) => {
    if (!cat.id || cat.id === params.targetId) return false;
    if (isSavingsCategory(cat.type)) return false;
    return getCategoryRemaining(cat) > 0;
  });
}

export type CoverOverageTransferPlan = {
  sourceId: string;
  targetId: string;
  amount: number;
  sourceNextBudgeted: number;
  targetNextBudgeted: number;
};

export type CoverOverageTransferResult =
  | { ok: true; plan: CoverOverageTransferPlan }
  | {
      ok: false;
      error:
        | "invalid_amount"
        | "missing_category"
        | "insufficient_remaining"
        | "not_over_budget"
        | "savings_source"
        | "savings_target";
    };

/**
 * Build a budgeted-amount transfer from a source category into an overspent target.
 * Does not move transactions — only redistributes category envelopes.
 */
export function buildCoverOverageTransfer(params: {
  categories: TransferCategory[];
  targetId: string;
  sourceId: string;
  amount: number;
}): CoverOverageTransferResult {
  const target = params.categories.find((c) => c.id === params.targetId);
  const source = params.categories.find((c) => c.id === params.sourceId);

  if (!target || !source) {
    return { ok: false, error: "missing_category" };
  }
  if (isSavingsCategory(target.type)) {
    return { ok: false, error: "savings_target" };
  }
  if (isSavingsCategory(source.type)) {
    return { ok: false, error: "savings_source" };
  }

  const overage = getCategoryOverageAmount({
    spent: target.spent,
    budgeted: target.budgeted,
  });
  if (overage <= 0) {
    return { ok: false, error: "not_over_budget" };
  }

  const amount = roundMoney(params.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "invalid_amount" };
  }

  const remaining = getCategoryRemaining(source);
  if (amount > remaining) {
    return { ok: false, error: "insufficient_remaining" };
  }

  return {
    ok: true,
    plan: {
      sourceId: source.id,
      targetId: target.id,
      amount,
      sourceNextBudgeted: roundMoney(source.budgeted - amount),
      targetNextBudgeted: roundMoney(target.budgeted + amount),
    },
  };
}

export function defaultTransferAmount(params: {
  target: TransferCategory;
  source: TransferCategory;
}): number {
  const overage = getCategoryOverageAmount({
    spent: params.target.spent,
    budgeted: params.target.budgeted,
  });
  const remaining = getCategoryRemaining(params.source);
  return roundMoney(Math.min(overage, remaining));
}

/** Suggested raised budgeted amount that covers current spend. */
export function suggestedRaisedBudgeted(target: TransferCategory): number {
  const spent = Number.isFinite(target.spent) ? target.spent : 0;
  const budgeted = Number.isFinite(target.budgeted) ? target.budgeted : 0;
  return roundMoney(Math.max(spent, budgeted));
}
