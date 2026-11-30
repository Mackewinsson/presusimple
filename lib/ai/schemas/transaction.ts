import { FunctionDeclaration, SchemaType } from "@google/generative-ai";

export const transactionFunctionDeclaration: FunctionDeclaration = {
  name: "extract_transactions",
  description: "Extract transactions from text, image, or voice audio",
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      transcript: {
        type: SchemaType.STRING,
        description: "Brief verbatim transcript when audio is provided",
      },
      transactions: {
        type: SchemaType.ARRAY,
        items: {
          type: SchemaType.OBJECT,
          properties: {
            description: { type: SchemaType.STRING },
            amount: { type: SchemaType.NUMBER },
            type: {
              type: SchemaType.STRING,
              format: "enum",
              enum: ["expense", "income"],
            },
            category: { type: SchemaType.STRING },
            suggestedCategories: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
              description: "Alternative category names only if match is weak",
            },
          },
          required: ["description", "amount", "type", "category"],
        },
      },
    },
    required: ["transactions"],
  },
};

export type ExtractTransactionsResponse = {
  transcript?: string;
  transactions: Array<{
    description: string;
    amount: number;
    type: "expense" | "income";
    category: string;
    suggestedCategories?: string[];
  }>;
};
