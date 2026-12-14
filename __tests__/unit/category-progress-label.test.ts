import {
  isCategoryFullySpent,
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
