/**
 * Consumption tiers for standard (expense) category progress bars.
 * Savings categories keep their separate rainbow style in the UI.
 *
 * Thresholds (spent / budgeted × 100):
 * - 0–20%   → green (level 1)
 * - 20–40%  → green (level 2)
 * - 40–60%  → yellow
 * - 60–80%  → orange
 * - 80%+    → red
 */
export const CATEGORY_PROGRESS_THRESHOLDS = {
  greenLowMax: 20,
  greenHighMax: 40,
  yellowMax: 60,
  orangeMax: 80,
} as const;

export type CategoryProgressBarClass =
  | "success"
  | "success-mid"
  | "caution"
  | "warning"
  | "danger"
  | "savings-rainbow";

/**
 * CSS modifier class for `.budget-progress-bar`.
 * Savings always use the rainbow; standard categories use the GYOR ladder.
 */
export function getCategoryProgressBarClass(params: {
  percentage: number;
  isSavings: boolean;
}): CategoryProgressBarClass {
  if (params.isSavings) {
    return "savings-rainbow";
  }

  const pct = Math.max(0, params.percentage);

  if (pct < CATEGORY_PROGRESS_THRESHOLDS.greenLowMax) {
    return "success";
  }
  if (pct < CATEGORY_PROGRESS_THRESHOLDS.greenHighMax) {
    return "success-mid";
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
 * Text emphasis next to the bar — mirrors the ladder without inventing new labels.
 */
export function getCategoryProgressLabelTone(params: {
  percentage: number;
  isSavingsDone: boolean;
  isOverBudget: boolean;
}): "success" | "caution" | "warning" | "danger" | "muted" {
  if (params.isSavingsDone) return "success";
  if (params.isOverBudget) return "danger";

  const pct = Math.max(0, params.percentage);
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.orangeMax) return "danger";
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.yellowMax) return "warning";
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.greenHighMax) return "caution";
  return "muted";
}
