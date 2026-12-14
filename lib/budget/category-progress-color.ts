/**
 * Consumption tiers for standard (expense) category progress bars.
 * Savings categories keep their separate rainbow style in the UI.
 *
 * Exact cutoffs (spent / budgeted × 100):
 * - [0, 20)  → green
 * - [20, 40) → yellow
 * - [40, 80) → orange
 * - [80, ∞)  → red (including 100% exhausted; label "done")
 */
export const CATEGORY_PROGRESS_THRESHOLDS = {
  greenMax: 20,
  yellowMax: 40,
  orangeMax: 80,
} as const;

export type CategoryProgressBarClass =
  | "success"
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
  isSavingsDone: boolean;
}): "success" | "caution" | "warning" | "danger" | "muted" {
  if (params.isSavingsDone) return "success";
  if (params.isFullySpent) return "danger";

  const pct = Math.max(0, params.percentage);
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.orangeMax) return "danger";
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.yellowMax) return "warning";
  if (pct >= CATEGORY_PROGRESS_THRESHOLDS.greenMax) return "caution";
  return "muted";
}
