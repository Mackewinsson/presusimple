/**
 * Progress label helpers next to a category bar.
 *
 * - Savings: at/above goal → "done" (rainbow; no over state)
 * - Standard: at full → "done" (red); past budget → "over" + overage
 * - Zero / non-positive budget with spend → over (not "done")
 */

export function isCategoryFullySpent(params: {
  spent: number;
  budgeted: number;
}): boolean {
  // Positive envelope met or exceeded; UI still prefers "over" when spent > budgeted.
  return params.budgeted > 0 && params.spent >= params.budgeted;
}

/** True when net spend is negative (refund / credit exceeds spending). */
export function isCategoryCredit(params: { spent: number }): boolean {
  const spent = Number.isFinite(params.spent) ? params.spent : 0;
  return spent < 0;
}

/** Spending strictly past a positive budget, or any spend against a zero/negative budget. */
export function isCategoryOverBudget(params: {
  spent: number;
  budgeted: number;
}): boolean {
  const spent = Number.isFinite(params.spent) ? params.spent : 0;
  const budgeted = Number.isFinite(params.budgeted) ? params.budgeted : 0;
  if (spent <= 0) return false;
  if (budgeted > 0) return spent > budgeted;
  // Zero or negative budgeted: any positive spend is over.
  return true;
}

export function getCategoryOverageAmount(params: {
  spent: number;
  budgeted: number;
}): number {
  if (!isCategoryOverBudget(params)) return 0;
  const spent = Number.isFinite(params.spent) ? params.spent : 0;
  const budgeted = Number.isFinite(params.budgeted) ? params.budgeted : 0;
  if (budgeted > 0) return spent - budgeted;
  // Against a zero/negative envelope, the whole spend is the overage.
  return spent;
}

/**
 * Consumption % for color bands.
 * Over-budget styling should use `isCategoryOverBudget` (not only this %).
 */
export function getCategoryConsumptionPercent(params: {
  spent: number;
  budgeted: number;
}): number {
  const spent = Number.isFinite(params.spent) ? params.spent : 0;
  const budgeted = Number.isFinite(params.budgeted) ? params.budgeted : 0;

  if (budgeted > 0) {
    // Negative spent (refunds) → 0% for the ramp.
    return Math.max(0, (spent / budgeted) * 100);
  }

  // No positive budget: empty unless there is spend (handled as over).
  return spent > 0 ? 101 : 0;
}

export function isSavingsGoalAchieved(params: {
  type?: string | null;
  spent: number;
  budgeted: number;
  savingsFeatureEnabled?: boolean;
}): boolean {
  const savingsOn = params.savingsFeatureEnabled !== false;
  if (!savingsOn || params.type !== "savings") return false;
  // Savings "done" when goal is met or exceeded (unchanged product rule).
  return params.budgeted > 0 && params.spent >= params.budgeted;
}
