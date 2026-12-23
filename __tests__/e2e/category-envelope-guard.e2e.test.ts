/**
 * E2E-style API flow: creating a savings category must carve from the existing
 * top envelope — never inflate totalBudgeted + totalAvailable.
 */
const mockDbConnect = jest.fn();
const mockCategoryFindOne = jest.fn();
const mockCategoryFind = jest.fn();
const mockCategorySave = jest.fn();
const mockCategoryFindByIdAndDelete = jest.fn();
const mockBudgetFindById = jest.fn();
const mockBudgetFindByIdAndUpdate = jest.fn();

jest.mock("@/lib/mongoose", () => ({
  dbConnect: (...args: unknown[]) => mockDbConnect(...args),
}));

function chainableFindOne(result: unknown) {
  const query: any = {
    sort: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue(result),
    then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return query;
}

jest.mock("@/models/Category", () => {
  function MockCategory(this: Record<string, unknown>, data: Record<string, unknown>) {
    Object.assign(this, data);
    this.save = mockCategorySave;
    this._id = "cat-new";
  }
  MockCategory.findOne = (...args: unknown[]) => mockCategoryFindOne(...args);
  MockCategory.find = (...args: unknown[]) => mockCategoryFind(...args);
  MockCategory.findByIdAndDelete = (...args: unknown[]) =>
    mockCategoryFindByIdAndDelete(...args);
  return { __esModule: true, default: MockCategory };
});

jest.mock("@/models/Expense", () => ({
  __esModule: true,
  default: {
    find: jest.fn(),
  },
}));

jest.mock("@/models/Budget", () => ({
  __esModule: true,
  default: {
    findById: (...args: unknown[]) => mockBudgetFindById(...args),
    findByIdAndUpdate: (...args: unknown[]) => mockBudgetFindByIdAndUpdate(...args),
  },
}));

import { POST } from "@/app/api/categories/route";

function createPostRequest(body: Record<string, unknown>) {
  return {
    json: async () => body,
  } as any;
}

describe("E2E: Category create envelope guard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // duplicate name → null, existing savings → null, max order → { order: 0 }
    mockCategoryFindOne
      .mockReturnValueOnce(chainableFindOne(null))
      .mockReturnValueOnce(chainableFindOne(null))
      .mockReturnValueOnce(chainableFindOne({ order: 0 }));
  });

  it("rejects savings that would exceed the top envelope (no inflate)", async () => {
    mockCategorySave.mockResolvedValue({
      _id: "cat-new",
      name: "Savings",
      budgeted: 100,
      type: "savings",
    });
    mockBudgetFindById.mockResolvedValue({
      _id: "budget-1",
      totalBudgeted: 1000,
      totalAvailable: 0,
    });
    mockCategoryFind.mockResolvedValue([
      { budgeted: 1000, type: "standard" },
      { budgeted: 100, type: "savings" },
    ]);
    mockCategoryFindByIdAndDelete.mockResolvedValue({});

    const response = await POST(
      createPostRequest({
        name: "Savings",
        budgeted: 100,
        budgetId: "budget-1",
        type: "savings",
        savingsPercent: 10,
      })
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toMatch(/exceeds available envelope/i);
    expect(mockBudgetFindByIdAndUpdate).not.toHaveBeenCalled();
    expect(mockCategoryFindByIdAndDelete).toHaveBeenCalled();
  });

  it("keeps the same top envelope when savings fits in available", async () => {
    mockCategorySave.mockResolvedValue({
      _id: "cat-new",
      name: "Savings",
      budgeted: 200,
      type: "savings",
      savingsPercent: 20,
    });
    mockBudgetFindById.mockResolvedValue({
      _id: "budget-1",
      totalBudgeted: 600,
      totalAvailable: 400,
    });
    mockCategoryFind.mockResolvedValue([
      { budgeted: 600, type: "standard" },
      { budgeted: 200, type: "savings" },
    ]);
    mockBudgetFindByIdAndUpdate.mockResolvedValue({
      _id: "budget-1",
      totalBudgeted: 800,
      totalAvailable: 200,
    });

    const response = await POST(
      createPostRequest({
        name: "Savings",
        budgeted: 200,
        budgetId: "budget-1",
        type: "savings",
        savingsPercent: 20,
      })
    );

    expect(response.status).toBe(201);
    expect(mockBudgetFindByIdAndUpdate).toHaveBeenCalledWith(
      "budget-1",
      {
        totalBudgeted: 800,
        totalAvailable: 200,
      },
      { new: true }
    );
    const update = mockBudgetFindByIdAndUpdate.mock.calls[0][1];
    expect(update.totalBudgeted + update.totalAvailable).toBe(1000);
  });
});
