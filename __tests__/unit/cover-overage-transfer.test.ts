import {
  buildCoverOverageTransfer,
  defaultTransferAmount,
  getCategoryRemaining,
  listOverageTransferSources,
  suggestedRaisedBudgeted,
} from "@/lib/budget/cover-overage-transfer";

describe("cover-overage-transfer", () => {
  const categories = [
    { id: "over", name: "Food", budgeted: 100, spent: 150, type: "standard" },
    { id: "room", name: "Fun", budgeted: 80, spent: 20, type: "standard" },
    { id: "tight", name: "Rent", budgeted: 50, spent: 50, type: "standard" },
    { id: "save", name: "Savings", budgeted: 200, spent: 10, type: "savings" },
  ];

  it("lists only non-savings sources with remaining, excluding target", () => {
    const sources = listOverageTransferSources({
      categories,
      targetId: "over",
    });
    expect(sources.map((s) => s.id)).toEqual(["room"]);
  });

  it("computes remaining and default transfer capped by overage", () => {
    expect(getCategoryRemaining(categories[1])).toBe(60);
    expect(
      defaultTransferAmount({
        target: categories[0],
        source: categories[1],
      })
    ).toBe(50);
  });

  it("builds a valid transfer plan", () => {
    const result = buildCoverOverageTransfer({
      categories,
      targetId: "over",
      sourceId: "room",
      amount: 40,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.sourceNextBudgeted).toBe(40);
    expect(result.plan.targetNextBudgeted).toBe(140);
  });

  it("rejects savings sources and insufficient remaining", () => {
    expect(
      buildCoverOverageTransfer({
        categories,
        targetId: "over",
        sourceId: "save",
        amount: 10,
      }).ok
    ).toBe(false);

    expect(
      buildCoverOverageTransfer({
        categories,
        targetId: "over",
        sourceId: "room",
        amount: 999,
      })
    ).toMatchObject({ ok: false, error: "insufficient_remaining" });
  });

  it("suggests raising budgeted to spent", () => {
    expect(suggestedRaisedBudgeted(categories[0])).toBe(150);
  });
});
