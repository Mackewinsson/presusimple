import {
  addToLifetimeTotal,
  cycleSavingsContribution,
} from "@/lib/budget/lifetime-savings";
import {
  clampSavingsAmount,
  savingsAmountFromPercent,
} from "@/lib/budget/savings-amount";

describe("lifetime savings accrual", () => {
  it("sums only savings category budgeted amounts for a cycle", () => {
    expect(
      cycleSavingsContribution([
        { type: "standard", budgeted: 500 },
        { type: "savings", budgeted: 200.9 },
        { type: "savings", budgeted: 50 },
      ])
    ).toBe(250);
  });

  it("ignores non-savings and floors safely", () => {
    expect(cycleSavingsContribution([{ type: "standard", budgeted: 999 }])).toBe(
      0
    );
    expect(cycleSavingsContribution([{ type: "savings", budgeted: -10 }])).toBe(
      0
    );
  });

  it("accumulates lifetime totals across cycles without carrying percent", () => {
    const afterMonth1 = addToLifetimeTotal(0, 300);
    const afterMonth2 = addToLifetimeTotal(afterMonth1, 150);
    expect(afterMonth1).toBe(300);
    expect(afterMonth2).toBe(450);
  });
});

describe("savings whole-unit amounts", () => {
  it("floors percent of envelope to whole units", () => {
    expect(savingsAmountFromPercent(1000, 20)).toBe(200);
    expect(savingsAmountFromPercent(999, 10)).toBe(99);
  });

  it("clamps to available room with no absolute minimum floor beyond spent", () => {
    expect(
      clampSavingsAmount({
        target: 300,
        spent: 0,
        envelopeTotal: 1000,
        otherCategoriesBudgeted: 800,
      })
    ).toBe(200);

    expect(
      clampSavingsAmount({
        target: 50,
        spent: 0,
        envelopeTotal: 1000,
        otherCategoriesBudgeted: 1000,
      })
    ).toBe(0);
  });
});
