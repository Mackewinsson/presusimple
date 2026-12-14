import { isSavingsCategory } from "@/lib/constants/category-types";

/**
 * Amount contributed to lifetime savings from one closed cycle.
 * Uses the savings category's budgeted (set-aside) amount — not spent —
 * because envelope savings are allocated, not necessarily "spent".
 */
export function cycleSavingsContribution(
  categories: Array<{ type?: string | null; budgeted?: number | null }>
): number {
  return categories.reduce((sum, category) => {
    if (!isSavingsCategory(category.type)) return sum;
    const budgeted = Number(category.budgeted) || 0;
    return sum + Math.max(0, Math.floor(budgeted));
  }, 0);
}

export function addToLifetimeTotal(
  currentTotal: number | null | undefined,
  cycleContribution: number
): number {
  const base = Math.max(0, Math.floor(Number(currentTotal) || 0));
  const add = Math.max(0, Math.floor(cycleContribution));
  return base + add;
}
