const mockFindOneUser = jest.fn();
const mockIsRemoteFeatureEnabled = jest.fn();
const mockGetServerSession = jest.fn();
const mockAdviceFindById = jest.fn();
const mockLoadLiveBudgetContext = jest.fn();

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

jest.mock("@/lib/auth", () => ({
  authOptions: {},
}));

jest.mock("@/lib/auth-middleware", () => ({
  requireAuth: jest.fn(),
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    findOne: (...args: unknown[]) => mockFindOneUser(...args),
  },
}));

jest.mock("@/models/BudgetAdvice", () => ({
  __esModule: true,
  default: {
    findById: (...args: unknown[]) => mockAdviceFindById(...args),
  },
}));

jest.mock("@/lib/features/is-remote-feature-enabled", () => ({
  isRemoteFeatureEnabledForUser: (...args: unknown[]) =>
    mockIsRemoteFeatureEnabled(...args),
}));

jest.mock("@/lib/ai/advisor-service", () => ({
  loadLiveBudgetContext: (...args: unknown[]) =>
    mockLoadLiveBudgetContext(...args),
  serializeAdvice: (advice: any) => ({
    _id: advice._id.toString(),
    reallocations: advice.reallocations,
  }),
}));

const mockApplyReallocations = jest.fn();
jest.mock("@/lib/budget/reallocate", () => {
  const actual = jest.requireActual("@/lib/budget/reallocate-validate");
  return {
    ...actual,
    applyReallocations: (...args: unknown[]) => mockApplyReallocations(...args),
  };
});

import { POST } from "@/app/api/ai/advisor/apply/route";
import { clearAdvisorBurstLimitForTests } from "@/lib/ai/advisor-access";
import {
  buildAdviceSnapshot,
  hashAdviceSnapshot,
} from "@/lib/budget/advice-snapshot";

const createRequest = (body: Record<string, unknown>) =>
  ({
    json: async () => body,
    headers: { get: () => null },
  }) as any;

describe("POST /api/ai/advisor/apply", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearAdvisorBurstLimitForTests();
    mockGetServerSession.mockResolvedValue({
      user: { email: "owner@example.com" },
    });
    mockFindOneUser.mockResolvedValue({
      _id: { toString: () => "user1" },
      email: "owner@example.com",
      plan: "pro",
      isPaid: true,
      trialEnd: null,
    });
    mockIsRemoteFeatureEnabled.mockResolvedValue(true);
  });

  it("rejects apply when advice snapshot is stale", async () => {
    const budget = {
      _id: { toString: () => "b1" },
      user: { toString: () => "user1" },
      month: 3,
      year: 2026,
      totalBudgeted: 1500,
      totalAvailable: 500,
    };
    const categories = [
      { _id: { toString: () => "c1" }, name: "Food", budgeted: 500 },
      { _id: { toString: () => "c2" }, name: "Rent", budgeted: 1000 },
    ];
    const expenses = [
      { categoryId: "c1", amount: 200, type: "expense" as const },
    ];

    const liveHash = hashAdviceSnapshot(
      buildAdviceSnapshot(budget, categories, expenses)
    );

    mockLoadLiveBudgetContext.mockResolvedValue({
      budget,
      categories,
      expenses,
    });

    mockAdviceFindById.mockResolvedValue({
      _id: { toString: () => "a1" },
      user: { toString: () => "user1" },
      budgetId: { toString: () => "b1" },
      snapshotHash: "stale-hash-not-" + liveHash,
      reallocations: [
        { categoryId: "c1", newBudgeted: 400 },
        { categoryId: "c2", newBudgeted: 1000 },
      ],
      save: jest.fn(),
    });

    const response = await POST(createRequest({ adviceId: "a1" }));
    const data = await response.json();

    expect(response.status).toBe(409);
    expect(data.code).toBe("stale");
    expect(mockApplyReallocations).not.toHaveBeenCalled();
  });

  it("rejects cutting below spent on apply", async () => {
    const budget = {
      _id: { toString: () => "b1" },
      user: { toString: () => "user1" },
      month: 3,
      year: 2026,
      totalBudgeted: 1500,
      totalAvailable: 500,
    };
    const categories = [
      { _id: { toString: () => "c1" }, name: "Food", budgeted: 500 },
      { _id: { toString: () => "c2" }, name: "Rent", budgeted: 1000 },
    ];
    const expenses = [
      { categoryId: "c1", amount: 450, type: "expense" as const },
    ];
    const snapshot = buildAdviceSnapshot(budget, categories, expenses);
    const hash = hashAdviceSnapshot(snapshot);

    mockLoadLiveBudgetContext.mockResolvedValue({
      budget,
      categories,
      expenses,
    });

    mockAdviceFindById.mockResolvedValue({
      _id: { toString: () => "a1" },
      user: { toString: () => "user1" },
      budgetId: { toString: () => "b1" },
      snapshotHash: hash,
      reallocations: [
        { categoryId: "c1", newBudgeted: 300 },
        { categoryId: "c2", newBudgeted: 1000 },
      ],
      save: jest.fn(),
    });

    const response = await POST(createRequest({ adviceId: "a1" }));
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain("Food");
    expect(mockApplyReallocations).not.toHaveBeenCalled();
  });

  it("applies valid reallocations for the owner", async () => {
    const budget = {
      _id: { toString: () => "b1" },
      user: { toString: () => "user1" },
      month: 3,
      year: 2026,
      totalBudgeted: 1500,
      totalAvailable: 500,
    };
    const categories = [
      { _id: { toString: () => "c1" }, name: "Food", budgeted: 500 },
      { _id: { toString: () => "c2" }, name: "Rent", budgeted: 1000 },
    ];
    const expenses = [
      { categoryId: "c1", amount: 100, type: "expense" as const },
    ];
    const snapshot = buildAdviceSnapshot(budget, categories, expenses);
    const hash = hashAdviceSnapshot(snapshot);
    const save = jest.fn();

    mockLoadLiveBudgetContext.mockResolvedValue({
      budget,
      categories,
      expenses,
    });

    mockAdviceFindById.mockResolvedValue({
      _id: { toString: () => "a1" },
      user: { toString: () => "user1" },
      budgetId: { toString: () => "b1" },
      snapshotHash: hash,
      reallocations: [
        { categoryId: "c1", newBudgeted: 400 },
        { categoryId: "c2", newBudgeted: 1000 },
      ],
      save,
    });

    mockApplyReallocations.mockResolvedValue(undefined);

    const response = await POST(createRequest({ adviceId: "a1" }));
    expect(response.status).toBe(200);
    expect(mockApplyReallocations).toHaveBeenCalled();
    expect(save).toHaveBeenCalled();
  });
});
