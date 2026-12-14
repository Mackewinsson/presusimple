export const FEATURES = {
  aiBudgeting: {
    label: "AI Budgeting",
    description: "Create budgets using natural language with AI",
    plans: ["pro"]
  },
  aiAdvisor: {
    label: "AI Spending Advisor",
    description: "Get weekly AI tips and a plan to reallocate your budget",
    plans: ["pro"]
  },
  transactionTextInput: {
    label: "Text-to-Transaction Input",
    description: "Convert text descriptions into transactions with AI",
    plans: ["pro"]
  },
  transactionVoiceInput: {
    label: "Voice-to-Transaction Input",
    description: "Dictate daily expenses by voice with AI (Paid Pro)",
    plans: ["pro"],
    paidOnly: true,
  },
  exportCSV: {
    label: "CSV Export",
    description: "Export your budget data to CSV format",
    plans: ["free", "pro"]
  },
  manualBudget: {
    label: "Manual Budget Setup",
    description: "Create budgets manually with categories and sections",
    plans: ["free", "pro"]
  },
  advancedAnalytics: {
    label: "Advanced Analytics",
    description: "Detailed spending insights and charts",
    plans: ["pro"]
  },
  unlimitedCategories: {
    label: "Unlimited Categories",
    description: "Create unlimited budget categories",
    plans: ["free", "pro"]
  },
  // budgetTemplates: {
  //   label: "Budget Templates",
  //   description: "Save and reuse budget templates",
  //   plans: ["pro"]
  // },
  // savingsGoals: {
  //   label: "Savings Goals",
  //   description: "Track progress towards savings targets",
  //   plans: ["pro"]
  // },
  prioritySupport: {
    label: "Priority Support",
    description: "Get priority customer support",
    plans: ["pro"]
  },
  sharedBudgets: {
    label: "Shared & Couple Budgets",
    description: "Collaborate on full monthly budgets with partners or roommates",
    plans: ["pro"]
  },
  categorySharing: {
    label: "Category-Level Sharing",
    description: "Share specific budget categories with collaborators",
    plans: ["pro"]
  }
} as const;

export type FeatureKey = keyof typeof FEATURES; 