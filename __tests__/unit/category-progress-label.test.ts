import {
  getCategoryConsumptionPercent,
  getCategoryOverageAmount,
  isCategoryCredit,
  isCategoryFullySpent,
  isCategoryOverBudget,
  isSavingsGoalAchieved,
} from "@/lib/budget/category-progress-label";

describe("isCategoryFullySpent", () => {
  it("is true when spent meets or exceeds a positive budget", () => {
    expect(isCategoryFullySpent({ spent: 100, budgeted: 100 })).toBe(true);
    expect(isCategoryFullySpent({ spent: 120, budgeted: 100 })).toBe(true);
    expect(isCategoryFullySpent({ spent: 99, budgeted: 100 })).toBe(false);
    expect(isCategoryFullySpent({ spent: 0, budgeted: 0 })).toBe(false);
  });
});

describe("isCategoryCredit", () => {
  it("is true only when spent is strictly negative", () => {
    expect(isCategoryCredit({ spent: -47.37 })).toBe(true);
    expect(isCategoryCredit({ spent: 0 })).toBe(false);
    expect(isCategoryCredit({ spent: 10 })).toBe(false);
    expect(isCategoryCredit({ spent: Number.NaN })).toBe(false);
  });
});

describe("isCategoryOverBudget", () => {
  it("is true only when spending strictly exceeds a positive budget", () => {
    expect(isCategoryOverBudget({ spent: 100, budgeted: 100 })).toBe(false);
    expect(isCategoryOverBudget({ spent: 120, budgeted: 100 })).toBe(true);
  });

  it("treats any spend against zero or negative budget as over", () => {
    expect(isCategoryOverBudget({ spent: 10, budgeted: 0 })).toBe(true);
    expect(isCategoryOverBudget({ spent: 10, budgeted: -50 })).toBe(true);
    expect(isCategoryOverBudget({ spent: 0, budgeted: 0 })).toBe(false);
    expect(isCategoryOverBudget({ spent: 0, budgeted: -50 })).toBe(false);
  });
});

describe("getCategoryOverageAmount", () => {
  it("returns the positive overspend amount", () => {
    expect(getCategoryOverageAmount({ spent: 250, budgeted: 200 })).toBe(50);
    expect(getCategoryOverageAmount({ spent: 200, budgeted: 200 })).toBe(0);
  });

  it("returns full spend as overage when budget is zero", () => {
    expect(getCategoryOverageAmount({ spent: 25, budgeted: 0 })).toBe(25);
  });

  it("handles very large overages", () => {
    expect(
      getCategoryOverageAmount({ spent: 1_000_000, budgeted: 10 })
    ).toBe(999_990);
  });
});

describe("getCategoryConsumptionPercent", () => {
  it("returns 0 for empty spend or empty budget with no spend", () => {
    expect(getCategoryConsumptionPercent({ spent: 0, budgeted: 100 })).toBe(0);
    expect(getCategoryConsumptionPercent({ spent: 0, budgeted: 0 })).toBe(0);
  });

  it("clamps negative spend to 0%", () => {
    expect(getCategoryConsumptionPercent({ spent: -20, budgeted: 100 })).toBe(0);
  });

  it("hits exact boundary percentages", () => {
    expect(getCategoryConsumptionPercent({ spent: 20, budgeted: 100 })).toBe(20);
    expect(getCategoryConsumptionPercent({ spent: 40, budgeted: 100 })).toBe(40);
    expect(getCategoryConsumptionPercent({ spent: 80, budgeted: 100 })).toBe(80);
    expect(getCategoryConsumptionPercent({ spent: 100, budgeted: 100 })).toBe(100);
  });

  it("signals over 100 when spend exists against a zero budget", () => {
    expect(getCategoryConsumptionPercent({ spent: 5, budgeted: 0 })).toBe(101);
  });
});

describe("isSavingsGoalAchieved", () => {
  it("is true only for filled savings categories", () => {
    expect(
      isSavingsGoalAchieved({
        type: "savings",
        spent: 200,
        budgeted: 200,
      })
    ).toBe(true);
    expect(
      isSavingsGoalAchieved({
        type: "savings",
        spent: 250,
        budgeted: 200,
      })
    ).toBe(true);
  });

  it("does not treat standard categories as done", () => {
    expect(
      isSavingsGoalAchieved({
        type: "standard",
        spent: 200,
        budgeted: 200,
      })
    ).toBe(false);
    expect(
      isSavingsGoalAchieved({
        type: undefined,
        spent: 200,
        budgeted: 200,
      })
    ).toBe(false);
  });

  it("requires a positive budgeted goal", () => {
    expect(
      isSavingsGoalAchieved({
        type: "savings",
        spent: 0,
        budgeted: 0,
      })
    ).toBe(false);
  });

  it("respects savingsFeatureEnabled off", () => {
    expect(
      isSavingsGoalAchieved({
        type: "savings",
        spent: 200,
        budgeted: 200,
        savingsFeatureEnabled: false,
      })
    ).toBe(false);
  });
});
