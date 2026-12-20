/**
 * Current-period `budgeted` vs the amount restored when the budget resets.
 *
 * Regular edits update both. A period-only overspend fix changes only the
 * current period and leaves the stored next-period amount in place.
 */

export type PlannedBudgetCategory = {
  budgeted: number;
  plannedBudgeted?: number | null;
};

function finiteAmount(value: unknown): number | null {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return amount;
}

/** Amount this category should use after a budget reset. */
export function resolveResetBudgeted(category: PlannedBudgetCategory): number {
  const planned = finiteAmount(category.plannedBudgeted);
  if (planned !== null) return planned;
  return finiteAmount(category.budgeted) ?? 0;
}

/**
 * Next amounts after a budget change.
 * - applyToNextBudget true: current and next-period amounts both become `nextBudgeted`
 * - applyToNextBudget false: current amount changes; next-period amount stays
 */
export function buildCategoryBudgetAmounts(params: {
  currentBudgeted: number;
  currentPlannedBudgeted?: number | null;
  nextBudgeted: number;
  applyToNextBudget: boolean;
}): { budgeted: number; plannedBudgeted: number } {
  const nextBudgeted = finiteAmount(params.nextBudgeted) ?? 0;
  if (params.applyToNextBudget) {
    return { budgeted: nextBudgeted, plannedBudgeted: nextBudgeted };
  }

  return {
    budgeted: nextBudgeted,
    plannedBudgeted: resolveResetBudgeted({
      budgeted: params.currentBudgeted,
      plannedBudgeted: params.currentPlannedBudgeted,
    }),
  };
}

/** Omitted flag means a normal edit: persist the new amount into the next period. */
export function shouldApplyBudgetChangeToNext(
  applyToNextBudget: unknown
): boolean {
  return applyToNextBudget !== false;
}
