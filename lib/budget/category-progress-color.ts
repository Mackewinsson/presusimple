/**
 * Consumption tiers for standard (expense) category progress bars.
 * Savings categories keep their separate rainbow style in the UI.
 *
 * Exact cutoffs (spent / budgeted × 100):
 * - [0, 20)   → green
 * - [20, 40)  → yellow
 * - [40, 80)  → orange
 * - [80, 100] → red ("done" at exactly 100%)
 * - > 100%    → deeper red ("over" + overage amount)
 *
 * Boundaries are inclusive on the lower end of each band after green
 * (20 → yellow, 40 → orange, 80 → red).
 */
export const CATEGORY_PROGRESS_THRESHOLDS = {
  greenMax: 20,
  yellowMax: 40,
  orangeMax: 80,
} as const;

export type CategoryProgressBarClass =
  | "success"
  | "credit"
  | "caution"
  | "warning"
  | "danger"
  | "danger-over"
  | "savings-rainbow";

/**
 * CSS modifier class for `.budget-progress-bar`.
 * Savings always use the rainbow; standard categories use credit green for
 * negative net spend, the GYOR ladder, and a distinct over-budget red when
 * spending exceeds the budget.
 */
export function getCategoryProgressBarClass(params: {
  percentage: number;
  isSavings: boolean;
  isOverBudget?: boolean;
  isCredit?: boolean;
}): CategoryProgressBarClass {
  if (params.isSavings) {
    return "savings-rainbow";
  }

  if (params.isCredit) {
    return "credit";
  }

  if (params.isOverBudget) {
    return "danger-over";
  }

  const pct = Number.isFinite(params.percentage)
    ? Math.max(0, params.percentage)
    : 0;

  if (pct < CATEGORY_PROGRESS_THRESHOLDS.greenMax) {
    return "success";
  }
  if (pct < CATEGORY_PROGRESS_THRESHOLDS.yellowMax) {
    return "caution";
  }
  if (pct < CATEGORY_PROGRESS_THRESHOLDS.orangeMax) {
    return "warning";
  }
  return "danger";
}

/**
 * Text emphasis next to the bar.
 */
export function getCategoryProgressLabelTone(params: {
  percentage: number;
  isFullySpent: boolean;
  isOverBudget: boolean;
  isSavingsDone: boolean;
  isCredit?: boolean;
}): "success" | "caution" | "warning" | "danger" | "danger-over" | "muted" {
  if (params.isSavingsDone) return "success";
  if (params.isCredit) return "success";
  if (params.isOverBudget) return "danger-over";
  if (params.isFullySpent) return "danger";

  const pct = Number.isFinite(params.percentage)
    ? Math.max(0, params.percentage)
    : 0;
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.orangeMax) return "danger";
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.yellowMax) return "warning";
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.greenMax) return "caution";
  return "muted";
}
