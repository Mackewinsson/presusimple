import { validateReallocations } from "@/lib/budget/reallocate-validate";

describe("validateReallocations", () => {
  const categories = [
    { id: "food", name: "Food", budgeted: 500, spent: 200 },
    { id: "rent", name: "Rent", budgeted: 1000, spent: 1000 },
    { id: "fun", name: "Fun", budgeted: 300, spent: 50 },
  ];

  it("accepts a valid redistribute that conserves the envelope", () => {
    const result = validateReallocations({
      categories,
      totalBudgeted: 1800,
      totalAvailable: 200,
      reallocations: [
        { categoryId: "food", newBudgeted: 400 },
        { categoryId: "rent", newBudgeted: 1000 },
        { categoryId: "fun", newBudgeted: 350 },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.envelopeTotal).toBe(2000);
    expect(result.nextTotalBudgeted).toBe(1750);
    expect(result.nextTotalAvailable).toBe(250);
  });

  it("rejects cutting a category below spent", () => {
    const result = validateReallocations({
      categories,
      totalBudgeted: 1800,
      totalAvailable: 200,
      reallocations: [
        { categoryId: "food", newBudgeted: 100 },
        { categoryId: "rent", newBudgeted: 1000 },
        { categoryId: "fun", newBudgeted: 300 },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("Food");
  });

  it("rejects unknown category ids", () => {
    const result = validateReallocations({
      categories,
      totalBudgeted: 1800,
      totalAvailable: 200,
      reallocations: [{ categoryId: "ghost", newBudgeted: 100 }],
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("Unknown categoryId");
  });

  it("rejects plans that exceed the envelope", () => {
    const result = validateReallocations({
      categories,
      totalBudgeted: 1800,
      totalAvailable: 200,
      reallocations: [
        { categoryId: "food", newBudgeted: 900 },
        { categoryId: "rent", newBudgeted: 1000 },
        { categoryId: "fun", newBudgeted: 300 },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("envelope");
  });

  it("fills missing categories with current budgeted", () => {
    const result = validateReallocations({
      categories,
      totalBudgeted: 1800,
      totalAvailable: 200,
      reallocations: [{ categoryId: "food", newBudgeted: 450 }],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.nextTotalBudgeted).toBe(1750);
    expect(result.updates.find((u) => u.categoryId === "rent")?.newBudgeted).toBe(
      1000
    );
  });
});
