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
      getCategoryProgressBarClass({ percentage: 100, isSavings: true })
    ).toBe("savings-rainbow");
  });

  it("uses green 0–20, yellow 20–40, orange 40–80, red 80–100", () => {
    // green [0, 20)
    expect(
      getCategoryProgressBarClass({ percentage: 0, isSavings: false })
    ).toBe("success");
    expect(
      getCategoryProgressBarClass({ percentage: 19.9, isSavings: false })
    ).toBe("success");

    // yellow [20, 40)
    expect(
      getCategoryProgressBarClass({
        percentage: CATEGORY_PROGRESS_THRESHOLDS.greenMax,
        isSavings: false,
      })
    ).toBe("caution");
    expect(
      getCategoryProgressBarClass({ percentage: 39.9, isSavings: false })
    ).toBe("caution");

    // orange [40, 80)
    expect(
      getCategoryProgressBarClass({
        percentage: CATEGORY_PROGRESS_THRESHOLDS.yellowMax,
        isSavings: false,
      })
    ).toBe("warning");
    expect(
      getCategoryProgressBarClass({ percentage: 79.9, isSavings: false })
    ).toBe("warning");

    // red [80, ∞)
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
  it("marks savings done as success and exhausted expense as danger", () => {
    expect(
      getCategoryProgressLabelTone({
        percentage: 100,
        isFullySpent: false,
        isSavingsDone: true,
      })
    ).toBe("success");
    expect(
      getCategoryProgressLabelTone({
        percentage: 100,
        isFullySpent: true,
        isSavingsDone: false,
      })
    ).toBe("danger");
  });
});
