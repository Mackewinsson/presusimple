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
import {
  AI_ADVISOR_SUBJECT_PROMPT,
  type AiAdvisorSubject,
} from "@/lib/constants/ai-advisor-subjects";

export async function extractBudgetAdvice(params: {
  snapshot: AdviceSnapshot;
  locale: "en" | "es";
  subject?: AiAdvisorSubject | null;
}): Promise<ExtractAdviceResponse> {
  const { snapshot, locale, subject } = params;
  const subjectMeta = subject ? AI_ADVISOR_SUBJECT_PROMPT[subject] : null;

  const subjectLine = subjectMeta
    ? `User requested ON-DEMAND advice focused on: ${subjectMeta.focus}. ${subjectMeta.tone}\n\n`
    : `User requested GENERAL weekly advice (no special subject).\n\n`;

  const userText = `${subjectLine}Here is my current budget snapshot for advice. Propose a rest-of-month plan and reallocations.\n\n${snapshotToPromptJson(snapshot)}`;

  return callGeminiTool<ExtractAdviceResponse>({
    systemInstruction: buildAdviceSystemPrompt(locale, {
      subjectFocus: subjectMeta?.focus,
      subjectTone: subjectMeta?.tone,
    }),
    userParts: [{ text: userText }],
    toolDeclaration: adviceFunctionDeclaration,
  });
}
