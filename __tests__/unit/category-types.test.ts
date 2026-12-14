import {
  CATEGORY_TYPE_SAVINGS,
  CATEGORY_TYPE_STANDARD,
  isSavingsCategory,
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
});
