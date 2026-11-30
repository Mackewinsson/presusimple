const mockCallGeminiTool = jest.fn();

jest.mock("@/lib/ai/gemini-client", () => ({
  callGeminiTool: (...args: unknown[]) => mockCallGeminiTool(...args),
}));

import { extractTransactionsFromInput } from "@/lib/ai/transaction-extract";

describe("extractTransactionsFromInput", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sends audio inlineData and returns transcript and transactions", async () => {
    mockCallGeminiTool.mockResolvedValue({
      transcript: "Hoy gasté 15 en almuerzo y 4 en café",
      transactions: [
        { description: "Almuerzo", amount: 15, type: "expense", category: "Food" },
        { description: "Café", amount: 4, type: "expense", category: "Food" },
      ],
    });

    const result = await extractTransactionsFromInput({
      audioBase64: "data:audio/webm;codecs=opus;base64,ZmFrZWF1ZGlv",
      categories: ["Food", "Transport"],
    });

    expect(mockCallGeminiTool).toHaveBeenCalledTimes(1);
    const callArg = mockCallGeminiTool.mock.calls[0][0];
    expect(callArg.systemInstruction).toContain("AVAILABLE CATEGORIES (use ONLY these): Food, Transport");
    expect(callArg.userParts).toEqual([
      {
        text: "Transcribe audio and extract all transactions.",
      },
      {
        inlineData: {
          mimeType: "audio/webm",
          data: "ZmFrZWF1ZGlv",
        },
      },
    ]);
    expect(result.transcript).toBe("Hoy gasté 15 en almuerzo y 4 en café");
    expect(result.transactions).toHaveLength(2);
  });

  it("includes optional text context alongside audio", async () => {
    mockCallGeminiTool.mockResolvedValue({
      transcript: "Lunch 12",
      transactions: [
        { description: "Lunch", amount: 12, type: "expense", category: "Food" },
      ],
    });

    await extractTransactionsFromInput({
      description: "Work trip",
      audioBase64: "data:audio/mp4;base64,bXA0ZGF0YQ==",
      categories: ["Food"],
    });

    const callArg = mockCallGeminiTool.mock.calls[0][0];
    expect(callArg.userParts[0]).toEqual({
      text: "Work trip\nTranscribe audio and extract all transactions.",
    });
    expect(callArg.userParts[1]).toEqual({
      inlineData: {
        mimeType: "audio/mp4",
        data: "bXA0ZGF0YQ==",
      },
    });
  });
});
