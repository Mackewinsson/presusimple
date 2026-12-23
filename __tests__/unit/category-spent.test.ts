import {
  getBudgetTotalSpent,
  getCategorySpent,
  isSpendableExpenseCategory,
} from "@/lib/budget/category-spent";

describe("category spent helpers", () => {
  const expenses = [
    { categoryId: "food", amount: 20, type: "expense" },
    { categoryId: "visa", amount: 50, type: "expense" },
  ];

  it("uses stored cycle spent for debt categories", () => {
    expect(
      getCategorySpent({
        category: { _id: "visa", type: "debt", spent: 40 },
        expenses,
      })
    ).toBe(40);
  });

  it("includes debt cycle spent in the budget total", () => {
    expect(
      getBudgetTotalSpent({
        categories: [
          { _id: "food", type: "standard", spent: 0 },
          { _id: "visa", type: "debt", spent: 40 },
        ],
        expenses: [{ categoryId: "food", amount: 20, type: "expense" }],
      })
    ).toBe(60);
  });

  it("keeps debt categories out of the daily expense picker", () => {
    expect(isSpendableExpenseCategory("standard")).toBe(true);
    expect(isSpendableExpenseCategory("debt")).toBe(false);
    expect(isSpendableExpenseCategory("receivable")).toBe(false);
  });
});
