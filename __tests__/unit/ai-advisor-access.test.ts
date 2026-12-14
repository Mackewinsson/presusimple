const mockFindOneUser = jest.fn();
const mockIsRemoteFeatureEnabled = jest.fn();
const mockGetServerSession = jest.fn();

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

jest.mock("@/lib/ai/config", () => ({
  isGeminiConfigured: () => true,
}));

jest.mock("@/lib/ai/advisor-service", () => ({
  loadLiveBudgetContext: jest.fn(),
  getLatestAdviceForWeek: jest.fn(),
  generateAndStoreAdvice: jest.fn(),
  countGenerationsThisWeek: jest.fn(),
  serializeAdvice: jest.fn(),
  AdvisorServiceError: class AdvisorServiceError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
}));

import { GET } from "@/app/api/ai/advisor/route";
import { clearAdvisorBurstLimitForTests } from "@/lib/ai/advisor-access";
import { loadLiveBudgetContext } from "@/lib/ai/advisor-service";

const createRequest = (url = "http://localhost/api/ai/advisor") =>
  ({
    url,
    headers: {
      get: () => null,
    },
  }) as any;

describe("GET /api/ai/advisor access", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearAdvisorBurstLimitForTests();
    mockGetServerSession.mockResolvedValue({
      user: { email: "pro@example.com" },
    });
  });

  it("returns 403 when user lacks Pro aiAdvisor access", async () => {
    mockFindOneUser.mockResolvedValue({
      _id: "user1",
      email: "pro@example.com",
      plan: "free",
      isPaid: false,
    });

    const response = await GET(createRequest());
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.error).toContain("Pro subscription required");
  });

  it("returns 403 when remote feature flag is off", async () => {
    mockFindOneUser.mockResolvedValue({
      _id: "user1",
      email: "pro@example.com",
      plan: "pro",
      isPaid: true,
      trialEnd: null,
    });
    mockIsRemoteFeatureEnabled.mockResolvedValue(false);

    const response = await GET(createRequest());
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.error).toContain("not available");
  });

  it("returns 404 when flag+Pro ok but no budget", async () => {
    mockFindOneUser.mockResolvedValue({
      _id: "user1",
      email: "pro@example.com",
      plan: "pro",
      isPaid: true,
      trialEnd: null,
    });
    mockIsRemoteFeatureEnabled.mockResolvedValue(true);
    (loadLiveBudgetContext as jest.Mock).mockResolvedValue(null);

    const response = await GET(createRequest());
    expect(response.status).toBe(404);
  });
});
