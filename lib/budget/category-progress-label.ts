/**
 * Progress label next to a category bar.
 *
 * When spent >= budgeted (and budgeted > 0):
 * - Savings: show "done" (goal filled)
 * - Standard / expense: show "done" as well (budget exhausted); bar stays red
 */

export function isCategoryFullySpent(params: {
  spent: number;
  budgeted: number;
}): boolean {
  return params.spent >= params.budgeted && params.budgeted > 0;
}

export function isSavingsGoalAchieved(params: {
  type?: string | null;
  spent: number;
  budgeted: number;
  savingsFeatureEnabled?: boolean;
}): boolean {
  const savingsOn = params.savingsFeatureEnabled !== false;
  if (!savingsOn || params.type !== "savings") return false;
  return isCategoryFullySpent(params);
}
