import { FunctionDeclaration, SchemaType } from "@google/generative-ai";

export const adviceFunctionDeclaration: FunctionDeclaration = {
  name: "generate_budget_advice",
  description:
    "Generate weekly spending advice and optional reallocations across existing budget categories only",
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      teaser: {
        type: SchemaType.STRING,
        description: "Short one-sentence tip for a modal (max ~140 characters)",
      },
      summary: {
        type: SchemaType.STRING,
        description:
          "Detailed but concise plan for the rest of the month (2-4 short paragraphs)",
      },
      actions: {
        type: SchemaType.ARRAY,
        items: { type: SchemaType.STRING },
        description: "Optional soft tips (behavioral, not reallocations)",
      },
      reallocations: {
        type: SchemaType.ARRAY,
        items: {
          type: SchemaType.OBJECT,
          properties: {
            categoryId: {
              type: SchemaType.STRING,
              description: "Existing category _id from the snapshot",
            },
            newBudgeted: {
              type: SchemaType.NUMBER,
              description: "Proposed budgeted amount (>= spent for that category)",
            },
          },
          required: ["categoryId", "newBudgeted"],
        },
      },
    },
    required: ["teaser", "summary", "reallocations"],
  },
};

export type ExtractAdviceResponse = {
  teaser: string;
  summary: string;
  actions?: string[];
  reallocations: Array<{
    categoryId: string;
    newBudgeted: number;
  }>;
};
