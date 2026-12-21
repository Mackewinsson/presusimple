import {
  buildCategoryBudgetAmounts,
  resolveResetBudgeted,
  shouldApplyBudgetChangeToNext,
} from "@/lib/budget/planned-budget";

describe("planned-budget", () => {
  it("falls back to the current budgeted amount when no planned amount is stored", () => {
    expect(resolveResetBudgeted({ budgeted: 120 })).toBe(120);
  });

  it("keeps the stored planned amount for a period-only fix", () => {
    expect(
      buildCategoryBudgetAmounts({
        currentBudgeted: 100,
        currentPlannedBudgeted: 100,
        nextBudgeted: 150,
        applyToNextBudget: false,
      })
    ).toEqual({ budgeted: 150, plannedBudgeted: 100 });
  });

  it("stacks a later period-only fix on the current amount without changing the planned amount", () => {
    const first = buildCategoryBudgetAmounts({
      currentBudgeted: 100,
      nextBudgeted: 140,
      applyToNextBudget: false,
    });
    const second = buildCategoryBudgetAmounts({
      currentBudgeted: first.budgeted,
      currentPlannedBudgeted: first.plannedBudgeted,
      nextBudgeted: 170,
      applyToNextBudget: false,
    });

    expect(second).toEqual({ budgeted: 170, plannedBudgeted: 100 });
  });

  it("replaces the planned amount when a later fix applies to the next budget", () => {
    const periodOnly = buildCategoryBudgetAmounts({
      currentBudgeted: 100,
      nextBudgeted: 140,
      applyToNextBudget: false,
    });
    const alsoNext = buildCategoryBudgetAmounts({
      currentBudgeted: periodOnly.budgeted,
      currentPlannedBudgeted: periodOnly.plannedBudgeted,
      nextBudgeted: 160,
      applyToNextBudget: true,
    });

    expect(alsoNext).toEqual({ budgeted: 160, plannedBudgeted: 160 });
  });

  it("does not clobber an existing planned amount on a later period-only fix", () => {
    expect(
      buildCategoryBudgetAmounts({
        currentBudgeted: 180,
        currentPlannedBudgeted: 90,
        nextBudgeted: 200,
        applyToNextBudget: false,
      })
    ).toEqual({ budgeted: 200, plannedBudgeted: 90 });
  });

  it("treats an omitted next-budget flag as a normal edit that persists", () => {
    expect(shouldApplyBudgetChangeToNext(undefined)).toBe(true);
    expect(shouldApplyBudgetChangeToNext(false)).toBe(false);
  });
});
