import {
  CATEGORY_PROGRESS_THRESHOLDS,
  getCategoryProgressBarClass,
  getCategoryProgressLabelTone,
} from "@/lib/budget/category-progress-color";

describe("getCategoryProgressBarClass", () => {
  it("always returns rainbow for savings", () => {
    expect(
      getCategoryProgressBarClass({ percentage: 0, isSavings: true })
    ).toBe("savings-rainbow");
    expect(
      getCategoryProgressBarClass({ percentage: 50, isSavings: true })
    ).toBe("savings-rainbow");
    expect(
      getCategoryProgressBarClass({ percentage: 100, isSavings: true })
    ).toBe("savings-rainbow");
  });

  it("uses the green → yellow → orange → red ladder for non-savings", () => {
    expect(
      getCategoryProgressBarClass({ percentage: 10, isSavings: false })
    ).toBe("success");
    expect(
      getCategoryProgressBarClass({
        percentage: CATEGORY_PROGRESS_THRESHOLDS.greenLowMax,
        isSavings: false,
      })
    ).toBe("success-mid");
    expect(
      getCategoryProgressBarClass({
        percentage: CATEGORY_PROGRESS_THRESHOLDS.greenHighMax,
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
});

describe("getCategoryProgressLabelTone", () => {
  it("keeps savings-done and over-budget tones", () => {
    expect(
      getCategoryProgressLabelTone({
        percentage: 100,
        isSavingsDone: true,
        isOverBudget: false,
      })
    ).toBe("success");
    expect(
      getCategoryProgressLabelTone({
        percentage: 110,
        isSavingsDone: false,
        isOverBudget: true,
      })
    ).toBe("danger");
  });
});
