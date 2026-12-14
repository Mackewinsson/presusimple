const mockFindOne = jest.fn();
const mockFindOneAndUpdate = jest.fn();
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
    findOne: (...args: unknown[]) => mockFindOne(...args),
    findOneAndUpdate: (...args: unknown[]) => mockFindOneAndUpdate(...args),
  },
}));

import { GET, PUT } from "@/app/api/users/savings-category/route";

const createGetRequest = () =>
  ({
    headers: { get: () => null },
  }) as any;

const createPutRequest = (body: Record<string, unknown>) =>
  ({
    json: async () => body,
    headers: { get: () => null },
  }) as any;

describe("/api/users/savings-category", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetServerSession.mockResolvedValue({
      user: { email: "user@example.com" },
    });
  });

  it("defaults to enabled when field is missing", async () => {
    mockFindOne.mockResolvedValue({ email: "user@example.com" });
    const response = await GET(createGetRequest());
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(data.savingsCategoryEnabled).toBe(true);
  });

  it("returns false when explicitly disabled", async () => {
    mockFindOne.mockResolvedValue({
      email: "user@example.com",
      savingsCategoryEnabled: false,
    });
    const response = await GET(createGetRequest());
    const data = await response.json();
    expect(data.savingsCategoryEnabled).toBe(false);
  });

  it("updates the setting", async () => {
    mockFindOneAndUpdate.mockResolvedValue({
      savingsCategoryEnabled: false,
    });
    const response = await PUT(
      createPutRequest({ savingsCategoryEnabled: false })
    );
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(data.savingsCategoryEnabled).toBe(false);
    expect(mockFindOneAndUpdate).toHaveBeenCalled();
  });
});
