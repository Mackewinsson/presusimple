const mockFindById = jest.fn();
const mockExtractTransactionsFromInput = jest.fn();

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    findById: (...args: unknown[]) => mockFindById(...args),
  },
}));

jest.mock("@/lib/ai/transaction-extract", () => ({
  extractTransactionsFromInput: (...args: unknown[]) =>
    mockExtractTransactionsFromInput(...args),
}));

import { POST } from "@/app/api/transactions/ai-parse/route";

const createMockRequest = (body: Record<string, unknown>) =>
  ({
    json: async () => body,
  }) as any;

describe("POST /api/transactions/ai-parse", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GEMINI_API_KEY = "test-key";
    mockFindById.mockResolvedValue({ plan: "pro", isPaid: true });
  });

  afterAll(() => {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  });

  it("returns 400 when description, imageBase64, and audioBase64 are all missing", async () => {
    const response = await POST(
      createMockRequest({
        userId: "user-missing-input",
        budgetId: "budget123",
      })
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 when audio format is unsupported", async () => {
    const response = await POST(
      createMockRequest({
        audioBase64: "data:audio/midi;base64,abc123",
        userId: "user-bad-audio",
        budgetId: "budget123",
      })
    );
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain("Unsupported audio format");
  });

  it("returns 403 when user lacks transactionTextInput access", async () => {
    mockFindById.mockResolvedValue({ plan: "free", isPaid: false });

    const response = await POST(
      createMockRequest({
        audioBase64: "data:audio/webm;base64,ZmFrZWF1ZGlv",
        userId: "user-free-tier",
        budgetId: "budget123",
        categories: ["Food"],
      })
    );

    expect(response.status).toBe(403);
  });

  it("returns 403 for audio when user is on unpaid trial, while allowing text input", async () => {
    mockFindById.mockResolvedValue({
      plan: "pro",
      isPaid: false,
      trialEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const audioResponse = await POST(
      createMockRequest({
        audioBase64: "data:audio/webm;base64,ZmFrZWF1ZGlv",
        userId: "user-trial-voice",
        budgetId: "budget123",
        categories: ["Food"],
      })
    );
    const audioData = await audioResponse.json();
    expect(audioResponse.status).toBe(403);
    expect(audioData.error).toContain("Paid Pro subscription required");

    mockExtractTransactionsFromInput.mockResolvedValue({
      transactions: [
        { description: "Coffee", amount: 5, type: "expense", category: "Food" },
      ],
    });
    const textResponse = await POST(
      createMockRequest({
        description: "Coffee 5",
        userId: "user-trial-text",
        budgetId: "budget123",
        categories: ["Food"],
      })
    );
    expect(textResponse.status).toBe(200);
  });

  it("parses voice audio and returns transactions with transcript", async () => {
    mockExtractTransactionsFromInput.mockResolvedValue({
      transcript: "Hoy gasté 10 euros en café y 25 en taxi",
      transactions: [
        { description: "Café", amount: 10, type: "expense", category: "Food" },
        { description: "Taxi", amount: 25, type: "expense", category: "Transport" },
      ],
    });

    const response = await POST(
      createMockRequest({
        audioBase64: "data:audio/webm;codecs=opus;base64,ZmFrZWF1ZGlv",
        userId: "user-pro-voice",
        budgetId: "budget123",
        categories: ["Food", "Transport"],
      })
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(mockExtractTransactionsFromInput).toHaveBeenCalledWith({
      description: undefined,
      imageBase64: undefined,
      audioBase64: "data:audio/webm;codecs=opus;base64,ZmFrZWF1ZGlv",
      categories: ["Food", "Transport"],
    });
    expect(data.transcript).toBe("Hoy gasté 10 euros en café y 25 en taxi");
    expect(data.transactions).toHaveLength(2);
  });
});
