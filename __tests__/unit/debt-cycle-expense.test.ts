import {
  getDebtCycleExpenseAmount,
  getDebtCycleReversalAmount,
} from "@/lib/debt/cycle-allocation";

describe("debt cycle allocation amounts", () => {
  it("uses the absolute payment as this cycle's spent amount", () => {
    expect(getDebtCycleExpenseAmount(-150)).toBe(150);
    expect(getDebtCycleExpenseAmount(40)).toBe(40);
  });

  it("caps a reversal at what was paid in this budget cycle", () => {
    expect(
      getDebtCycleReversalAmount({ reversal: 80, cycleSpent: 50 })
    ).toBe(50);
    expect(
      getDebtCycleReversalAmount({ reversal: 20, cycleSpent: 50 })
    ).toBe(20);
    expect(
      getDebtCycleReversalAmount({ reversal: 20, cycleSpent: 0 })
    ).toBe(0);
  });
});
