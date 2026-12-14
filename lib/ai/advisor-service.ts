import Budget from "@/models/Budget";
import Category from "@/models/Category";
import Expense from "@/models/Expense";
import BudgetAdvice, { IBudgetAdvice } from "@/models/BudgetAdvice";
import { extractBudgetAdvice } from "@/lib/ai/advice-extract";
import {
  buildAdviceSnapshot,
  getIsoWeekKey,
  hashAdviceSnapshot,
} from "@/lib/budget/advice-snapshot";
import { validateReallocations } from "@/lib/budget/reallocate-validate";
import { AI_ADVISOR_MAX_GENERATIONS_PER_WEEK } from "@/lib/constants/ai-advisor";

export async function loadLiveBudgetContext(userId: string) {
  const budget = await Budget.findOne({ user: userId }).sort({
    createdAt: -1,
  });
  if (!budget) {
    return null;
  }

  const categories = await Category.find({ budgetId: budget._id.toString() }).sort({
    order: 1,
  });
  const expenses = await Expense.find({ budget: budget._id });

  return { budget, categories, expenses };
}

export function serializeAdvice(advice: IBudgetAdvice) {
  return {
    _id: String(advice._id),
    budgetId: String(advice.budgetId),
    weekKey: advice.weekKey,
    locale: advice.locale,
    teaser: advice.teaser,
    summary: advice.summary,
    actions: advice.actions ?? [],
    reallocations: (advice.reallocations ?? []).map((r) => ({
      categoryId: r.categoryId,
      newBudgeted: r.newBudgeted,
    })),
    snapshotHash: advice.snapshotHash,
    source: advice.source,
    appliedAt: advice.appliedAt ?? null,
    createdAt: advice.createdAt,
    updatedAt: advice.updatedAt,
  };
}

export async function countGenerationsThisWeek(
  userId: string,
  weekKey: string
): Promise<number> {
  return BudgetAdvice.countDocuments({ user: userId, weekKey });
}

export async function getLatestAdviceForWeek(params: {
  userId: string;
  budgetId: string;
  weekKey: string;
}): Promise<IBudgetAdvice | null> {
  return BudgetAdvice.findOne({
    user: params.userId,
    budgetId: params.budgetId,
    weekKey: params.weekKey,
  }).sort({ createdAt: -1 });
}

export async function listAdviceForUser(params: {
  userId: string;
  limit?: number;
}): Promise<IBudgetAdvice[]> {
  const limit = Math.min(Math.max(params.limit ?? 30, 1), 50);
  return BudgetAdvice.find({ user: params.userId })
    .sort({ createdAt: -1 })
    .limit(limit);
}

export async function getAdviceByIdForUser(params: {
  userId: string;
  adviceId: string;
}): Promise<IBudgetAdvice | null> {
  const advice = await BudgetAdvice.findById(params.adviceId);
  if (!advice || advice.user.toString() !== params.userId) {
    return null;
  }
  return advice;
}

export async function generateAndStoreAdvice(params: {
  userId: string;
  locale: "en" | "es";
  source: "auto" | "manual";
}): Promise<{ advice: IBudgetAdvice; snapshotHash: string; stale: false }> {
  const ctx = await loadLiveBudgetContext(params.userId);
  if (!ctx) {
    throw new AdvisorServiceError("No budget found", "no_budget");
  }

  const { budget, categories, expenses } = ctx;
  if (categories.length === 0) {
    throw new AdvisorServiceError(
      "Add budget categories before requesting advice",
      "no_categories"
    );
  }

  const weekKey = getIsoWeekKey();
  const generationCount = await countGenerationsThisWeek(params.userId, weekKey);
  if (generationCount >= AI_ADVISOR_MAX_GENERATIONS_PER_WEEK) {
    throw new AdvisorServiceError(
      "Weekly advice generation limit reached. Try again next week.",
      "week_limit"
    );
  }

  const snapshot = buildAdviceSnapshot(budget, categories, expenses);
  const snapshotHash = hashAdviceSnapshot(snapshot);
  const raw = await extractBudgetAdvice({
    snapshot,
    locale: params.locale,
  });

  if (!raw?.teaser || !raw?.summary || !Array.isArray(raw.reallocations)) {
    throw new AdvisorServiceError(
      "Invalid response format from AI. Please try again.",
      "invalid_ai"
    );
  }

  const categoryStates = snapshot.categories.map((c) => ({
    id: c.id,
    name: c.name,
    budgeted: c.budgeted,
    spent: c.spent,
  }));

  const validation = validateReallocations({
    categories: categoryStates,
    totalBudgeted: snapshot.totalBudgeted,
    totalAvailable: snapshot.totalAvailable,
    reallocations: raw.reallocations,
  });

  // If AI proposed invalid reallocations, store advice with empty reallocations
  // so the user still gets text guidance.
  const safeReallocations = validation.ok
    ? validation.updates.map((u) => ({
        categoryId: u.categoryId,
        newBudgeted: u.newBudgeted,
      }))
    : [];

  const advice = await BudgetAdvice.create({
    user: params.userId,
    budgetId: budget._id,
    weekKey,
    locale: params.locale,
    teaser: String(raw.teaser).slice(0, 280),
    summary: String(raw.summary).slice(0, 4000),
    actions: Array.isArray(raw.actions)
      ? raw.actions.map((a) => String(a).slice(0, 300)).slice(0, 8)
      : [],
    reallocations: safeReallocations,
    snapshotHash,
    source: params.source,
  });

  return { advice, snapshotHash, stale: false };
}

export class AdvisorServiceError extends Error {
  code:
    | "no_budget"
    | "no_categories"
    | "week_limit"
    | "invalid_ai"
    | "stale"
    | "not_owner"
    | "not_found";

  constructor(
    message: string,
    code: AdvisorServiceError["code"]
  ) {
    super(message);
    this.code = code;
    this.name = "AdvisorServiceError";
  }
}
