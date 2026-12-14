/**
 * Progress label next to a category bar.
 *
 * Locked display rule (savings only):
 * When a savings category is fully filled (spent >= budgeted), show "done"
 * instead of "0% over" / "N% over". Other categories are unchanged.
 */
export function isSavingsGoalAchieved(params: {
  type?: string | null;
  spent: number;
  budgeted: number;
  savingsFeatureEnabled?: boolean;
}): boolean {
  const savingsOn = params.savingsFeatureEnabled !== false;
  if (!savingsOn || params.type !== "savings") return false;
  return params.spent >= params.budgeted && params.budgeted > 0;
}
