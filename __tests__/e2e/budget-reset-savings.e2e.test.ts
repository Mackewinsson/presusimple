/**
 * E2E-style API flow: month reset clears cycle savings, accrues lifetime,
 * and does not carry amount/% into the next cycle.
 */
const mockGetServerSession = jest.fn();
const mockUserFindOne = jest.fn();
const mockBudgetFindOne = jest.fn();
const mockBudgetFindByIdAndUpdate = jest.fn();
const mockBudgetFindById = jest.fn();
const mockCategoryFind = jest.fn();
const mockCategoryUpdateMany = jest.fn();
const mockCategoryDeleteMany = jest.fn();
const mockCategoryFindByIdAndUpdate = jest.fn();
const mockExpenseFind = jest.fn();
const mockExpenseDeleteMany = jest.fn();
const mockUserFindById = jest.fn();

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

jest.mock("@/lib/auth", () => ({
  authOptions: {},
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    findOne: (...args: unknown[]) => mockUserFindOne(...args),
    findById: (...args: unknown[]) => mockUserFindById(...args),
  },
}));

jest.mock("@/models/Budget", () => ({
  __esModule: true,
  default: {
    findOne: (...args: unknown[]) => mockBudgetFindOne(...args),
    findByIdAndUpdate: (...args: unknown[]) => mockBudgetFindByIdAndUpdate(...args),
    findById: (...args: unknown[]) => mockBudgetFindById(...args),
  },
}));

jest.mock("@/models/Category", () => ({
  __esModule: true,
  default: {
    find: (...args: unknown[]) => mockCategoryFind(...args),
    updateMany: (...args: unknown[]) => mockCategoryUpdateMany(...args),
    deleteMany: (...args: unknown[]) => mockCategoryDeleteMany(...args),
    findByIdAndUpdate: (...args: unknown[]) =>
      mockCategoryFindByIdAndUpdate(...args),
  },
}));

jest.mock("@/models/Expense", () => ({
  __esModule: true,
  default: {
    find: (...args: unknown[]) => mockExpenseFind(...args),
    deleteMany: (...args: unknown[]) => mockExpenseDeleteMany(...args),
  },
}));

jest.mock("@/models/Debt", () => ({
  __esModule: true,
  default: {
    findById: jest.fn().mockResolvedValue(null),
  },
}));

import { POST } from "@/app/api/budgets/reset/route";

describe("E2E: Budget reset savings lifecycle", () => {
  const userId = "user-1";
  const budgetId = "budget-1";
  let userDoc: {
    _id: string;
    lifetimeSavingsTotal: number;
    save: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetServerSession.mockResolvedValue({
      user: { email: "user@example.com" },
    });

    userDoc = {
      _id: userId,
      lifetimeSavingsTotal: 500,
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockUserFindOne.mockResolvedValue(userDoc);
    mockUserFindById.mockResolvedValue(userDoc);

    mockBudgetFindOne.mockReturnValue({
      sort: () =>
        Promise.resolve({
          _id: budgetId,
          month: 3,
          year: 2026,
          totalBudgeted: 800,
          totalAvailable: 200,
        }),
    });

    // Category.find is called multiple times:
    // 1) snapshot all categories
    // 2) clearCycleSavings: find savings
    // 3) remaining categories after delete
    const allCats = [
      {
        _id: "c-rent",
        name: "Rent",
        budgeted: 600,
        spent: 100,
        type: "standard",
      },
      {
        _id: "c-savings",
        name: "Savings",
        budgeted: 200,
        spent: 0,
        type: "savings",
        savingsPercent: 20,
      },
    ];

    mockCategoryFind
      .mockResolvedValueOnce(allCats) // snapshot
      .mockResolvedValueOnce([allCats[1]]) // savings for clear
      .mockResolvedValueOnce([allCats[0]]); // remaining after delete

    mockCategoryDeleteMany.mockResolvedValue({ deletedCount: 1 });
    mockCategoryUpdateMany.mockResolvedValue({ modifiedCount: 1 });
    mockCategoryFindByIdAndUpdate.mockResolvedValue({});
    mockExpenseFind.mockResolvedValue([
      { amount: 100, type: "expense" },
    ]);
    mockExpenseDeleteMany.mockResolvedValue({ deletedCount: 1 });

    mockBudgetFindByIdAndUpdate.mockResolvedValue({
      _id: budgetId,
      totalBudgeted: 600,
      totalAvailable: 400,
    });
    mockBudgetFindById.mockResolvedValue({
      _id: budgetId,
      totalBudgeted: 600,
      totalAvailable: 400,
    });
  });

  it("accrues savings to lifetime, deletes cycle savings, preserves envelope", async () => {
    const response = await POST({} as any);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.savingsCleared).toBe(true);
    expect(data.cycleSavingsContribution).toBe(200);
    expect(data.lifetimeSavingsTotal).toBe(700);
    expect(userDoc.lifetimeSavingsTotal).toBe(700);
    expect(userDoc.save).toHaveBeenCalled();
    expect(mockCategoryDeleteMany).toHaveBeenCalled();

    // Envelope preserved: original 800+200=1000 → after reset 600+400=1000
    const budgetUpdate = mockBudgetFindByIdAndUpdate.mock.calls.at(-1)?.[1];
    expect(budgetUpdate.totalBudgeted).toBe(600);
    expect(budgetUpdate.totalAvailable).toBe(400);
    expect(budgetUpdate.totalBudgeted + budgetUpdate.totalAvailable).toBe(1000);
  });

  it("restores the planned amount after a period-only overspend fix", async () => {
    const remaining = [
      {
        _id: "c-food",
        name: "Food",
        budgeted: 180,
        plannedBudgeted: 120,
        spent: 0,
        type: "standard",
      },
    ];

    mockCategoryFind
      .mockReset()
      .mockResolvedValueOnce(remaining)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(remaining);
    mockCategoryDeleteMany.mockResolvedValue({ deletedCount: 0 });

    const response = await POST({} as any);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(mockCategoryFindByIdAndUpdate).toHaveBeenCalledWith(
      "c-food",
      expect.objectContaining({
        budgeted: 120,
        plannedBudgeted: 120,
      })
    );

    const budgetUpdate = mockBudgetFindByIdAndUpdate.mock.calls.at(-1)?.[1];
    expect(budgetUpdate.totalBudgeted).toBe(120);
    expect(data.savedData.categories[0].budgeted).toBe(180);
  });
});
