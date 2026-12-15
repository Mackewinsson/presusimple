const mockFindOneUser = jest.fn();
const mockIsRemoteFeatureEnabled = jest.fn();
const mockGetServerSession = jest.fn();
const mockListAdviceForUser = jest.fn();
const mockLoadLiveBudgetContext = jest.fn();
const mockCountGenerationsThisWeek = jest.fn();
const mockCountOnDemandGenerationsThisWeek = jest.fn();
const mockCountAdviceBySubject = jest.fn();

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

jest.mock("@/lib/features/is-remote-feature-enabled", () => ({
  isRemoteFeatureEnabledForUser: (...args: unknown[]) =>
    mockIsRemoteFeatureEnabled(...args),
}));

jest.mock("@/lib/ai/advisor-service", () => ({
  listAdviceForUser: (...args: unknown[]) => mockListAdviceForUser(...args),
  loadLiveBudgetContext: (...args: unknown[]) =>
    mockLoadLiveBudgetContext(...args),
  countGenerationsThisWeek: (...args: unknown[]) =>
    mockCountGenerationsThisWeek(...args),
  countOnDemandGenerationsThisWeek: (...args: unknown[]) =>
    mockCountOnDemandGenerationsThisWeek(...args),
  countAdviceBySubject: (...args: unknown[]) =>
    mockCountAdviceBySubject(...args),
  serializeAdvice: (advice: any) => ({
    _id: String(advice._id),
    teaser: advice.teaser,
    subject: advice.subject ?? null,
  }),
}));

import { GET } from "@/app/api/ai/advisor/history/route";
import { clearAdvisorBurstLimitForTests } from "@/lib/ai/advisor-access";

const createRequest = () =>
  ({
    url: "http://localhost/api/ai/advisor/history",
    headers: { get: () => null },
  }) as any;

describe("GET /api/ai/advisor/history", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearAdvisorBurstLimitForTests();
    mockGetServerSession.mockResolvedValue({
      user: { email: "pro@example.com" },
    });
    mockFindOneUser.mockResolvedValue({
      _id: { toString: () => "user1" },
      email: "pro@example.com",
      plan: "pro",
      isPaid: true,
      trialEnd: null,
    });
    mockIsRemoteFeatureEnabled.mockResolvedValue(true);
    mockCountGenerationsThisWeek.mockResolvedValue(1);
    mockCountOnDemandGenerationsThisWeek.mockResolvedValue(2);
    mockCountAdviceBySubject.mockResolvedValue({ cut_expenses: 1 });
    mockLoadLiveBudgetContext.mockResolvedValue({
      budget: { user: { toString: () => "user1" } },
    });
  });

  it("returns advice items for an authorized user", async () => {
    mockListAdviceForUser.mockResolvedValue([
      { _id: "a1", teaser: "Cut dining this week", subject: "cut_expenses" },
    ]);

    const response = await GET(createRequest());
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.items).toHaveLength(1);
    expect(data.items[0].teaser).toContain("dining");
    expect(data.items[0].subject).toBe("cut_expenses");
    expect(data.generationsRemaining).toBe(2);
    expect(data.onDemandRemaining).toBe(3);
    expect(data.subjectCounts).toEqual({ cut_expenses: 1 });
  });

  it("returns 403 when remote flag is off", async () => {
    mockIsRemoteFeatureEnabled.mockResolvedValue(false);
    const response = await GET(createRequest());
    expect(response.status).toBe(403);
  });
});
