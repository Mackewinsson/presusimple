export const transactionSystemPrompt = `Extract all financial transactions from text, receipt image, or voice audio using ONLY the provided categories.

Rules:
- Use ONLY exact category names from the provided list; never invent new categories.
- Pick the closest category; only include suggestedCategories (from the provided list) when the best match is weak.
- Set type to "expense" or "income" (default "expense" if unclear) with a concise description and positive numeric amount.
- Handle multiple transactions per input.
- If audio is provided, write a brief verbatim transcription in its spoken language into "transcript".`;
