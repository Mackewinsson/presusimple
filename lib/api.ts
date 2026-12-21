// lib/api.ts
export interface Budget {
  _id: string;
  month: number;
  year: number;
  totalBudgeted: number;
  totalAvailable: number;
  user: string;
}

export type CategoryType = "standard" | "savings" | "debt" | "receivable";

export interface Category {
  _id?: string;
  id?: string;
  name: string;
  budgeted: number;
  /** Amount restored when the budget resets. */
  plannedBudgeted?: number | null;
  spent: number;
  budgetId: string;
  order?: number;
  type?: CategoryType;
  /** % of total envelope for savings categories (single-user budgets). */
  savingsPercent?: number | null;
  debtId?: string | null;
}

export type CategoryUpdates = Partial<Category> & {
  /** When false, the budgeted change applies only to the current period. */
  applyToNextBudget?: boolean;
};

export interface Expense {
  _id: string;
  categoryId: string;
  amount: number;
  description: string;
  date: string;
  type: "expense" | "income";
}

export interface MonthlyBudgetExpenseSnapshot {
  amount: number;
  date: string;
  type: "expense" | "income";
  categoryName: string;
}

export interface MonthlyBudget {
  _id: string;
  name: string;
  month: string;
  year: number;
  categories: {
    name: string;
    budgeted: number;
    spent: number;
  }[];
  totalBudgeted: number;
  totalSpent: number;
  expensesCount: number;
  expenses?: MonthlyBudgetExpenseSnapshot[];
  createdAt: string;
}

// User API
export const getUserByEmail = async (email: string) => {
  const res = await fetch(`/api/users?email=${encodeURIComponent(email)}`);
  if (!res.ok) throw new Error("Failed to fetch user");
  const users = await res.json();
  return users[0];
};

// Currency API functions
export const currencyApi = {
  // Get user's currency preference
  getUserCurrency: async (): Promise<string> => {
    const response = await fetch("/api/users/currency");
    if (!response.ok) {
      throw new Error("Failed to get user currency");
    }
    const data = await response.json();
    return data.currency;
  },

  // Update user's currency preference
  updateUserCurrency: async (currency: string): Promise<{ currency: string }> => {
    const response = await fetch("/api/users/currency", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency }),
    });
    if (!response.ok) throw new Error("Failed to update user currency");
    return response.json();
  },
};

export type DecimalSeparator = "dot" | "comma";

// Decimal separator API
export const decimalSeparatorApi = {
  get: async (): Promise<DecimalSeparator> => {
    const response = await fetch("/api/users/decimal-separator");
    if (!response.ok) throw new Error("Failed to get decimal separator");
    const data = await response.json();
    return data.decimalSeparator === "comma" ? "comma" : "dot";
  },
  update: async (decimalSeparator: DecimalSeparator): Promise<{ decimalSeparator: DecimalSeparator }> => {
    const response = await fetch("/api/users/decimal-separator", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decimalSeparator }),
    });
    if (!response.ok) throw new Error("Failed to update decimal separator");
    return response.json();
  },
};

export const savingsCategoryApi = {
  get: async (): Promise<boolean> => {
    const response = await fetch("/api/users/savings-category");
    if (!response.ok) throw new Error("Failed to get savings category setting");
    const data = await response.json();
    return data.savingsCategoryEnabled !== false;
  },
  update: async (
    savingsCategoryEnabled: boolean
  ): Promise<{ savingsCategoryEnabled: boolean }> => {
    const response = await fetch("/api/users/savings-category", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ savingsCategoryEnabled }),
    });
    if (!response.ok) {
      throw new Error("Failed to update savings category setting");
    }
    return response.json();
  },
};

// Budget API functions
export const budgetApi = {
  // Get budget for a user
  getBudget: async (userId: string): Promise<Budget | null> => {
    const response = await fetch(`/api/budgets?user=${userId}`);
    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error("Failed to fetch budget");
    }
    const budgets = await response.json();
    // Return the most recent budget (first in the sorted list)
    return budgets[0] || null;
  },

  // Create a new budget
  createBudget: async (budgetData: {
    month: number;
    year: number;
    totalBudgeted: number;
    totalAvailable: number;
    user: string;
  }): Promise<Budget> => {
    const response = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(budgetData),
    });
    if (!response.ok) throw new Error("Failed to create budget");
    return response.json();
  },

  // Update budget
  updateBudget: async (
    id: string,
    updates: Partial<Budget>
  ): Promise<Budget> => {
    const response = await fetch(`/api/budgets/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (!response.ok) throw new Error("Failed to update budget");
    return response.json();
  },



  // Delete budget
  deleteBudget: async (id: string): Promise<void> => {
    const response = await fetch(`/api/budgets/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) throw new Error("Failed to delete budget");
  },

  // Reset budget (clear expenses and reset spent amounts)
  resetBudget: async (userId: string): Promise<void> => {
    const response = await fetch("/api/budgets/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (!response.ok) throw new Error("Failed to reset budget");
  },
};

// Category API functions
export const categoryApi = {
  // Get categories for a user (no-store so reorder refetch gets fresh order)
  getCategories: async (userId: string): Promise<Category[]> => {
    const response = await fetch(`/api/categories?user=${userId}`, {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Failed to fetch categories");
    return response.json();
  },

  // Get categories for a budget
  getCategoriesByBudget: async (budgetId: string): Promise<Category[]> => {
    const response = await fetch(`/api/categories?budget=${budgetId}`);
    if (!response.ok) throw new Error("Failed to fetch categories");
    return response.json();
  },

  // Create a new category
  createCategory: async (categoryData: {
    name: string;
    budgeted: number;
    budgetId: string;
    userId: string;
    type?: CategoryType;
    savingsPercent?: number | null;
  }): Promise<Category> => {
    const response = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(categoryData),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to create category");
    }
    return response.json();
  },

  // Update category
  updateCategory: async (
    id: string,
    updates: CategoryUpdates
  ): Promise<Category> => {
    const response = await fetch(`/api/categories/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to update category");
    }
    return response.json();
  },

  // Delete category
  deleteCategory: async (id: string): Promise<void> => {
    const response = await fetch(`/api/categories/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) throw new Error("Failed to delete category");
  },

  // Reorder categories
  reorderCategories: async (
    budgetId: string,
    categoryIds: string[]
  ): Promise<void> => {
    const response = await fetch("/api/categories/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ budgetId, categoryIds }),
    });
    if (!response.ok) throw new Error("Failed to reorder categories");
  },
};

// Expense API functions
export const expenseApi = {
  // Get expenses for a user
  getExpenses: async (userId: string): Promise<Expense[]> => {
    const response = await fetch(`/api/expenses?user=${userId}`);
    if (!response.ok) throw new Error("Failed to fetch expenses");
    return response.json();
  },

  // Create a new expense
  createExpense: async (expenseData: {
    user: string;
    budget: string;
    categoryId: string;
    amount: number;
    description: string;
    date: string;
    type: "expense" | "income";
  }): Promise<Expense> => {
    const response = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(expenseData),
    });
    if (!response.ok) throw new Error("Failed to create expense");
    return response.json();
  },

  // Update expense
  updateExpense: async (
    id: string,
    updates: Partial<Expense>
  ): Promise<Expense> => {
    const response = await fetch(`/api/expenses/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (!response.ok) throw new Error("Failed to update expense");
    return response.json();
  },

  // Delete expense
  deleteExpense: async (id: string): Promise<void> => {
    const response = await fetch(`/api/expenses/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) throw new Error("Failed to delete expense");
  },
};

// Monthly Budget API functions
export const monthlyBudgetApi = {
  // Get monthly budgets for a user
  getMonthlyBudgets: async (userId: string): Promise<MonthlyBudget[]> => {
    const response = await fetch(`/api/monthly-budgets?user=${userId}`);
    if (!response.ok) throw new Error("Failed to fetch monthly budgets");
    return response.json();
  },

  // Get a single monthly budget by id
  getMonthlyBudget: async (id: string): Promise<MonthlyBudget> => {
    const response = await fetch(`/api/monthly-budgets/${id}`);
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("Monthly budget not found");
      }
      throw new Error("Failed to fetch monthly budget");
    }
    return response.json();
  },

  // Save monthly budget snapshot
  saveMonthlyBudget: async (budgetData: {
    name: string;
    month: string;
    year: number;
    categories: {
      name: string;
      budgeted: number;
      spent: number;
    }[];
    totalBudgeted: number;
    totalSpent: number;
    expensesCount: number;
    expenses?: MonthlyBudgetExpenseSnapshot[];
    userId: string;
  }): Promise<MonthlyBudget> => {
    const response = await fetch("/api/monthly-budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(budgetData),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to save monthly budget");
    }
    return response.json();
  },

  // Delete monthly budget
  deleteMonthlyBudget: async (id: string): Promise<void> => {
    const response = await fetch(`/api/monthly-budgets/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) throw new Error("Failed to delete monthly budget");
  },
};

export interface AdvisorReallocation {
  categoryId: string;
  newBudgeted: number;
}

export interface BudgetAdvice {
  _id: string;
  budgetId: string;
  weekKey: string;
  locale: "en" | "es";
  teaser: string;
  summary: string;
  actions: string[];
  reallocations: AdvisorReallocation[];
  snapshotHash: string;
  source: "auto" | "manual" | "on_demand";
  subject: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdvisorSnapshotCategory {
  id: string;
  name: string;
  budgeted: number;
  spent: number;
  remaining: number;
}

export interface AdvisorSnapshot {
  envelopeTotal: number;
  totalAvailable: number;
  totalBudgeted: number;
  daysLeftInMonth: number;
  categories: AdvisorSnapshotCategory[];
}

export interface AdvisorResponse {
  advice: BudgetAdvice;
  stale: boolean;
  generationsRemaining: number;
  onDemandRemaining?: number;
  isOwner: boolean;
  snapshot: AdvisorSnapshot | null;
}

export interface AdvisorHistoryResponse {
  items: BudgetAdvice[];
  generationsRemaining: number;
  onDemandRemaining: number;
  subjectCounts?: Record<string, number>;
  isOwner: boolean;
  hasBudget: boolean;
}

export interface AdvisorApplyResponse {
  message: string;
  advice: BudgetAdvice;
  result: {
    totalBudgeted: number;
    totalAvailable: number;
    updates: Array<{
      categoryId: string;
      name: string;
      previousBudgeted: number;
      newBudgeted: number;
      spent: number;
    }>;
  };
}

async function throwAdvisorApiError(
  response: Response,
  fallbackMessage: string
): Promise<never> {
  const errorData = await response.json().catch(() => ({}));
  // Force remote flag refresh when server denies access (UI/API lag)
  if (response.status === 403) {
    const { requestRemoteFeatureFlagsRefresh } = await import(
      "@/lib/features/refresh-remote-flags"
    );
    requestRemoteFeatureFlagsRefresh();
  }
  const err = new Error(
    (errorData as { error?: string }).error || fallbackMessage
  ) as Error & { code?: string; status?: number };
  if ((errorData as { code?: string }).code) {
    err.code = (errorData as { code?: string }).code;
  }
  err.status = response.status;
  throw err;
}

export const advisorApi = {
  getAdvice: async (params: {
    locale?: "en" | "es";
    fresh?: boolean;
  } = {}): Promise<AdvisorResponse> => {
    const url = new URL("/api/ai/advisor", window.location.origin);
    if (params.locale) url.searchParams.set("locale", params.locale);
    if (params.fresh) url.searchParams.set("fresh", "1");

    const response = await fetch(url.toString(), { method: "GET" });
    if (!response.ok) {
      await throwAdvisorApiError(response, "Failed to load AI advice");
    }
    return response.json();
  },

  listAdvice: async (limit = 30): Promise<AdvisorHistoryResponse> => {
    const url = new URL("/api/ai/advisor/history", window.location.origin);
    url.searchParams.set("limit", String(limit));
    const response = await fetch(url.toString(), { method: "GET" });
    if (!response.ok) {
      await throwAdvisorApiError(response, "Failed to load advice history");
    }
    return response.json();
  },

  getAdviceById: async (adviceId: string): Promise<AdvisorResponse> => {
    const response = await fetch(`/api/ai/advisor/history/${adviceId}`, {
      method: "GET",
    });
    if (!response.ok) {
      await throwAdvisorApiError(response, "Failed to load advice");
    }
    return response.json();
  },

  generateAdvice: async (params: {
    locale?: "en" | "es";
    /** When set, creates on-demand subject advice (separate weekly allowance). */
    subject?: string;
  } = {}): Promise<AdvisorResponse> => {
    const response = await fetch("/api/ai/advisor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locale: params.locale ?? "en",
        ...(params.subject ? { subject: params.subject } : {}),
      }),
    });
    if (!response.ok) {
      await throwAdvisorApiError(response, "Failed to generate AI advice");
    }
    return response.json();
  },

  applyAdvice: async (adviceId: string): Promise<AdvisorApplyResponse> => {
    const response = await fetch("/api/ai/advisor/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adviceId }),
    });
    if (!response.ok) {
      await throwAdvisorApiError(response, "Failed to apply reallocations");
    }
    return response.json();
  },
};

async function readApiError(response: Response, fallback: string) {
  const data = await response.json().catch(() => ({}));
  throw new Error(data.error || fallback);
}

export const debtApi = {
  list: async (): Promise<import("@/lib/debt/client-types").Debt[]> => {
    const response = await fetch("/api/debts", { cache: "no-store" });
    if (!response.ok) await readApiError(response, "Failed to fetch debts");
    return response.json();
  },
  create: async (
    input: import("@/lib/debt/client-types").CreateDebtInput
  ): Promise<import("@/lib/debt/client-types").Debt> => {
    const response = await fetch("/api/debts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!response.ok) await readApiError(response, "Failed to create debt");
    return response.json();
  },
  update: async (
    id: string,
    updates: Partial<import("@/lib/debt/client-types").CreateDebtInput>
  ): Promise<import("@/lib/debt/client-types").Debt> => {
    const response = await fetch(`/api/debts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (!response.ok) await readApiError(response, "Failed to update debt");
    return response.json();
  },
  remove: async (id: string): Promise<void> => {
    const response = await fetch(`/api/debts/${id}`, { method: "DELETE" });
    if (!response.ok) await readApiError(response, "Failed to delete debt");
  },
  adjust: async (
    id: string,
    payload: { delta: number }
  ): Promise<import("@/lib/debt/client-types").Debt> => {
    const response = await fetch(`/api/debts/${id}/adjust`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) await readApiError(response, "Failed to adjust debt");
    return response.json();
  },
  invite: async (
    id: string,
    payload: { email: string }
  ): Promise<import("@/lib/debt/client-types").Debt> => {
    const response = await fetch(`/api/debts/${id}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) await readApiError(response, "Failed to invite collaborator");
    return response.json();
  },
  respond: async (
    id: string,
    accept: boolean
  ): Promise<import("@/lib/debt/client-types").Debt | { message: string }> => {
    const response = await fetch(`/api/debts/${id}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    });
    if (!response.ok) {
      await readApiError(response, "Failed to respond to invitation");
    }
    return response.json();
  },
  removeCollaborator: async (
    id: string
  ): Promise<import("@/lib/debt/client-types").Debt> => {
    const response = await fetch(`/api/debts/${id}/collaborator`, {
      method: "DELETE",
    });
    if (!response.ok) {
      await readApiError(response, "Failed to remove collaborator");
    }
    return response.json();
  },
};
