const mockCallGeminiTool = jest.fn();

jest.mock("@/lib/ai/gemini-client", () => ({
  callGeminiTool: (...args: unknown[]) => mockCallGeminiTool(...args),
}));

import { extractBudgetAdvice } from "@/lib/ai/advice-extract";
import type { AdviceSnapshot } from "@/lib/budget/advice-snapshot";

describe("extractBudgetAdvice", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("calls Gemini with advice tool declaration and locale prompt", async () => {
    mockCallGeminiTool.mockResolvedValue({
      teaser: "Slow down on dining",
      summary: "You are ahead of pace on food.",
      actions: ["Cook twice this week"],
      reallocations: [{ categoryId: "c1", newBudgeted: 400 }],
    });

    const snapshot: AdviceSnapshot = {
      budgetId: "b1",
      month: 3,
      year: 2026,
      daysLeftInMonth: 10,
      envelopeTotal: 2000,
      totalBudgeted: 1500,
      totalAvailable: 500,
      totalSpent: 200,
      categories: [
        {
          id: "c1",
          name: "Food",
          budgeted: 500,
          spent: 200,
          remaining: 300,
        },
      ],
      overspentCategories: [],
      expenseCount: 2,
    };

    const result = await extractBudgetAdvice({ snapshot, locale: "en" });

    expect(result.teaser).toContain("dining");
    expect(mockCallGeminiTool).toHaveBeenCalledTimes(1);
    const arg = mockCallGeminiTool.mock.calls[0][0];
    expect(arg.toolDeclaration.name).toBe("generate_budget_advice");
    expect(arg.systemInstruction).toContain("English");
    expect(arg.userParts[0].text).toContain("c1");
  });
});
