import { callGeminiTool } from "@/lib/ai/gemini-client";
import { buildAdviceSystemPrompt } from "@/lib/ai/prompts/advice";
import {
  adviceFunctionDeclaration,
  ExtractAdviceResponse,
} from "@/lib/ai/schemas/advice";
import {
  AdviceSnapshot,
  snapshotToPromptJson,
} from "@/lib/budget/advice-snapshot";

export async function extractBudgetAdvice(params: {
  snapshot: AdviceSnapshot;
  locale: "en" | "es";
}): Promise<ExtractAdviceResponse> {
  const { snapshot, locale } = params;
  const userText = `Here is my current budget snapshot for advice. Propose a rest-of-month plan and reallocations.\n\n${snapshotToPromptJson(snapshot)}`;

  return callGeminiTool<ExtractAdviceResponse>({
    systemInstruction: buildAdviceSystemPrompt(locale),
    userParts: [{ text: userText }],
    toolDeclaration: adviceFunctionDeclaration,
  });
}
