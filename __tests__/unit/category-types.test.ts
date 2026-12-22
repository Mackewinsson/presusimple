import {
  CATEGORY_TYPE_SAVINGS,
  CATEGORY_TYPE_STANDARD,
  isSavingsCategory,
  reorderCategories,
  sortCategoriesWithSavingsFirst,
} from "@/lib/constants/category-types";

describe("category types", () => {
  it("identifies savings categories", () => {
    expect(isSavingsCategory(CATEGORY_TYPE_SAVINGS)).toBe(true);
    expect(isSavingsCategory(CATEGORY_TYPE_STANDARD)).toBe(false);
    expect(isSavingsCategory(undefined)).toBe(false);
  });

  it("pins savings first while preserving relative order", () => {
    const sorted = sortCategoriesWithSavingsFirst([
      { name: "Food", type: "standard", order: 0 },
      { name: "Rent", type: "standard", order: 1 },
      { name: "Savings", type: "savings", order: 5 },
      { name: "Fun", type: "standard", order: 2 },
    ]);

    expect(sorted.map((c) => c.name)).toEqual([
      "Savings",
      "Food",
      "Rent",
      "Fun",
    ]);
  });

  it("pins receivables and debts after savings", () => {
    const sorted = sortCategoriesWithSavingsFirst([
      { name: "Food", type: "standard", order: 0 },
      { name: "Visa", type: "debt", order: 3 },
      { name: "Loan back", type: "receivable", order: 4 },
      { name: "Savings", type: "savings", order: 5 },
    ]);
    expect(sorted.map((c) => c.name)).toEqual([
      "Savings",
      "Loan back",
      "Visa",
      "Food",
    ]);
  });
});

describe("reorderCategories", () => {
  it("reorders standard categories and reassigns order so sorting preserves it", () => {
    const initial = [
      { id: "s", name: "Savings", type: "savings", order: 0 },
      { id: "r", name: "Rent", type: "standard", order: 1 },
      { id: "f", name: "Food", type: "standard", order: 2 },
      { id: "b", name: "Bills", type: "standard", order: 3 },
    ];

    const reordered = reorderCategories(initial, 3, 1, {
      pinSavingsFirst: true,
    });

    expect(reordered.map((c) => [c.name, c.order])).toEqual([
      ["Savings", 0],
      ["Bills", 1],
      ["Rent", 2],
      ["Food", 3],
    ]);
    expect(sortCategoriesWithSavingsFirst(reordered).map((c) => c.name)).toEqual([
      "Savings",
      "Bills",
      "Rent",
      "Food",
    ]);
  });

  it("keeps savings, receivables, and debts pinned when moving standard categories to index 0", () => {
    const initial = [
      { id: "s", name: "Savings", type: "savings", order: 0 },
      { id: "rec", name: "Loan", type: "receivable", order: 1 },
      { id: "d", name: "Visa", type: "debt", order: 2 },
      { id: "r", name: "Rent", type: "standard", order: 3 },
      { id: "b", name: "Bills", type: "standard", order: 4 },
    ];

    const reordered = reorderCategories(initial, 4, 0, {
      pinSavingsFirst: true,
    });

    expect(reordered.map((c) => c.name)).toEqual([
      "Savings",
      "Loan",
      "Visa",
      "Bills",
      "Rent",
    ]);
    expect(reordered.map((c) => c.order)).toEqual([0, 1, 2, 3, 4]);
  });

  it("normalizes duplicate order values when moving a category", () => {
    const initial = [
      { id: "r", name: "Rent", type: "standard", order: 0 },
      { id: "f", name: "Food", type: "standard", order: 0 },
      { id: "b", name: "Bills", type: "standard", order: 0 },
    ];

    const reordered = reorderCategories(initial, 2, 0, {
      pinSavingsFirst: true,
    });

    expect(reordered.map((c) => [c.name, c.order])).toEqual([
      ["Bills", 0],
      ["Rent", 1],
      ["Food", 2],
    ]);
    expect(sortCategoriesWithSavingsFirst(reordered).map((c) => c.name)).toEqual([
      "Bills",
      "Rent",
      "Food",
    ]);
  });

  it("does not move pinned savings or linked money categories", () => {
    const initial = [
      { id: "s", name: "Savings", type: "savings", order: 0 },
      { id: "d", name: "Visa", type: "debt", order: 1 },
      { id: "r", name: "Rent", type: "standard", order: 2 },
    ];

    expect(reorderCategories(initial, 0, 2, { pinSavingsFirst: true })).toBe(
      initial
    );
    expect(reorderCategories(initial, 1, 2, { pinSavingsFirst: true })).toBe(
      initial
    );
  });

  it("allows reordering savings when pinSavingsFirst is false", () => {
    const initial = [
      { id: "s", name: "Savings", type: "savings", order: 0 },
      { id: "r", name: "Rent", type: "standard", order: 1 },
      { id: "b", name: "Bills", type: "standard", order: 2 },
    ];

    const reordered = reorderCategories(initial, 0, 2, {
      pinSavingsFirst: false,
    });

    expect(reordered.map((c) => [c.name, c.order])).toEqual([
      ["Rent", 0],
      ["Bills", 1],
      ["Savings", 2],
    ]);
  });
});

