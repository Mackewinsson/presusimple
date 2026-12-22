import {
  CATEGORY_PROGRESS_THRESHOLDS,
  getCategoryProgressBarClass,
  getCategoryProgressLabelTone,
} from "@/lib/budget/category-progress-color";

describe("getCategoryProgressBarClass", () => {
  it("always returns rainbow for savings, including over-budget spend", () => {
    expect(
      getCategoryProgressBarClass({ percentage: 0, isSavings: true })
    ).toBe("savings-rainbow");
    expect(
      getCategoryProgressBarClass({
        percentage: 150,
        isSavings: true,
        isOverBudget: true,
      })
    ).toBe("savings-rainbow");
  });

  it("maps inclusive lower boundaries: 20 yellow, 40 orange, 80 red", () => {
    expect(
      getCategoryProgressBarClass({ percentage: 19.9, isSavings: false })
    ).toBe("success");
    expect(
      getCategoryProgressBarClass({
        percentage: CATEGORY_PROGRESS_THRESHOLDS.greenMax,
        isSavings: false,
      })
    ).toBe("caution");
    expect(
      getCategoryProgressBarClass({
        percentage: CATEGORY_PROGRESS_THRESHOLDS.yellowMax,
        isSavings: false,
      })
    ).toBe("warning");
    expect(
      getCategoryProgressBarClass({
        percentage: CATEGORY_PROGRESS_THRESHOLDS.orangeMax,
        isSavings: false,
      })
    ).toBe("danger");
    expect(
      getCategoryProgressBarClass({ percentage: 100, isSavings: false })
    ).toBe("danger");
  });

  it("uses deeper danger-over when spending exceeds the budget", () => {
    expect(
      getCategoryProgressBarClass({
        percentage: 125,
        isSavings: false,
        isOverBudget: true,
      })
    ).toBe("danger-over");
    expect(
      getCategoryProgressBarClass({
        percentage: 10_000,
        isSavings: false,
        isOverBudget: true,
      })
    ).toBe("danger-over");
  });

  it("returns credit class for standard categories with negative spend", () => {
    expect(
      getCategoryProgressBarClass({
        percentage: 0,
        isSavings: false,
        isCredit: true,
      })
    ).toBe("credit");
    expect(
      getCategoryProgressBarClass({
        percentage: 0,
        isSavings: true,
        isCredit: true,
      })
    ).toBe("savings-rainbow");
  });

  it("treats non-finite percentage as empty green", () => {
    expect(
      getCategoryProgressBarClass({
        percentage: Number.NaN,
        isSavings: false,
      })
    ).toBe("success");
  });
});

describe("getCategoryProgressLabelTone", () => {
  it("distinguishes done, over, and savings done tones", () => {
    expect(
      getCategoryProgressLabelTone({
        percentage: 100,
        isFullySpent: false,
        isOverBudget: false,
        isSavingsDone: true,
      })
    ).toBe("success");
    expect(
      getCategoryProgressLabelTone({
        percentage: 100,
        isFullySpent: true,
        isOverBudget: false,
        isSavingsDone: false,
      })
    ).toBe("danger");
    expect(
      getCategoryProgressLabelTone({
        percentage: 125,
        isFullySpent: true,
        isOverBudget: true,
        isSavingsDone: false,
      })
    ).toBe("danger-over");
    expect(
      getCategoryProgressLabelTone({
        percentage: 0,
        isFullySpent: false,
        isOverBudget: false,
        isSavingsDone: false,
        isCredit: true,
      })
    ).toBe("success");
  });
});
