import { Part } from "@google/generative-ai";
import { callGeminiTool } from "@/lib/ai/gemini-client";
import { parseAudioBase64 } from "@/lib/ai/parse-audio";
import { parseImageBase64 } from "@/lib/ai/parse-image";
import { transactionSystemPrompt } from "@/lib/ai/prompts/transaction";
import {
  ExtractTransactionsResponse,
  transactionFunctionDeclaration,
} from "@/lib/ai/schemas/transaction";

function buildTransactionPrompt(categories?: string[]): string {
  if (!categories || categories.length === 0) {
    return transactionSystemPrompt;
  }

  return `${transactionSystemPrompt}\n\nAVAILABLE CATEGORIES (use ONLY these): ${categories.join(", ")}`;
}

function buildUserParts(
  description?: string,
  imageBase64?: string,
  audioBase64?: string
): Part[] {
  const parts: Part[] = [];
  const trimmedDescription = description?.trim();

  if (audioBase64 && imageBase64) {
    parts.push({
      text: trimmedDescription
        ? `${trimmedDescription}\nTranscribe audio and extract transactions from audio + image.`
        : "Transcribe audio and extract transactions from audio and image.",
    });
  } else if (audioBase64) {
    parts.push({
      text: trimmedDescription
        ? `${trimmedDescription}\nTranscribe audio and extract all transactions.`
        : "Transcribe audio and extract all transactions.",
    });
  } else if (imageBase64) {
    parts.push({
      text: trimmedDescription || "Extract transactions from this image.",
    });
  } else {
    parts.push({ text: description ?? "" });
  }

  if (audioBase64) {
    const { mimeType, data } = parseAudioBase64(audioBase64);
    parts.push({ inlineData: { mimeType, data } });
  }

  if (imageBase64) {
    const { mimeType, data } = parseImageBase64(imageBase64);
    parts.push({ inlineData: { mimeType, data } });
  }

  return parts;
}

export async function extractTransactionsFromInput({
  description,
  imageBase64,
  audioBase64,
  categories,
}: {
  description?: string;
  imageBase64?: string;
  audioBase64?: string;
  categories?: string[];
}): Promise<ExtractTransactionsResponse> {
  return callGeminiTool<ExtractTransactionsResponse>({
    systemInstruction: buildTransactionPrompt(categories),
    userParts: buildUserParts(description, imageBase64, audioBase64),
    toolDeclaration: transactionFunctionDeclaration,
  });
}
