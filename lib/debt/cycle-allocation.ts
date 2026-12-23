import { toMoneyAmount, toWholeUnits } from "@/lib/debt/progress";

export function getDebtCycleExpenseAmount(delta: number): number {
  return Math.abs(toWholeUnits(delta));
}

export function getDebtCycleReversalAmount(params: {
  reversal: number;
  cycleSpent: number;
}): number {
  const reversal = Math.max(0, toMoneyAmount(params.reversal));
  const cycleSpent = Math.max(0, toMoneyAmount(params.cycleSpent));
  return Math.min(reversal, cycleSpent);
}
