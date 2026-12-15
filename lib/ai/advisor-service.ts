import mongoose from "mongoose";
import Budget from "@/models/Budget";
import Category from "@/models/Category";
import Expense from "@/models/Expense";
import BudgetAdvice, {
  IBudgetAdvice,
  BudgetAdviceSource,
} from "@/models/BudgetAdvice";
import { extractBudgetAdvice } from "@/lib/ai/advice-extract";
import {
  buildAdviceSnapshot,
  getIsoWeekKey,
  hashAdviceSnapshot,
} from "@/lib/budget/advice-snapshot";
import { validateReallocations } from "@/lib/budget/reallocate-validate";
import {
  AI_ADVISOR_MAX_GENERATIONS_PER_WEEK,
  AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK,
  AI_ADVISOR_MAX_STORED_ADVICE,
} from "@/lib/constants/ai-advisor";
import type { AiAdvisorSubject } from "@/lib/constants/ai-advisor-subjects";

export async function loadLiveBudgetContext(userId: string) {
  const budget = await Budget.findOne({ user: userId }).sort({
    createdAt: -1,
  });
  if (!budget) {
    return null;
  }

  const categories = await Category.find({ budgetId: budget._id.toString() }).sort(
    {
      order: 1,
    }
  );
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
    subject: advice.subject ?? null,
    appliedAt: advice.appliedAt ?? null,
    createdAt: advice.createdAt,
    updatedAt: advice.updatedAt,
  };
}

/** General weekly/auto + general refresh (not on-demand subject). */
export async function countGeneralGenerationsThisWeek(
  userId: string,
  weekKey: string
): Promise<number> {
  return BudgetAdvice.countDocuments({
    user: userId,
    weekKey,
    source: { $in: ["auto", "manual"] },
  });
}

export async function countOnDemandGenerationsThisWeek(
  userId: string,
  weekKey: string
): Promise<number> {
  return BudgetAdvice.countDocuments({
    user: userId,
    weekKey,
    source: "on_demand",
  });
}

/** @deprecated use countGeneralGenerationsThisWeek — kept for older call sites */
export async function countGenerationsThisWeek(
  userId: string,
  weekKey: string
): Promise<number> {
  return countGeneralGenerationsThisWeek(userId, weekKey);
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
    source: { $in: ["auto", "manual"] },
  }).sort({ createdAt: -1 });
}

export async function listAdviceForUser(params: {
  userId: string;
  limit?: number;
}): Promise<IBudgetAdvice[]> {
  const limit = Math.min(
    Math.max(params.limit ?? 30, 1),
    AI_ADVISOR_MAX_STORED_ADVICE
  );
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

/** Aggregate subject usage for the user (admin/product analytics seed). */
export async function countAdviceBySubject(
  userId: string
): Promise<Record<string, number>> {
  const rows = await BudgetAdvice.aggregate<{ _id: string; count: number }>([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        subject: { $nin: [null, ""] },
      },
    },
    { $group: { _id: "$subject", count: { $sum: 1 } } },
  ]);
  const out: Record<string, number> = {};
  for (const row of rows) {
    if (row._id) out[row._id] = row.count;
  }
  return out;
}

async function pruneStoredAdvice(userId: string): Promise<void> {
  const total = await BudgetAdvice.countDocuments({ user: userId });
  const overflow = total - AI_ADVISOR_MAX_STORED_ADVICE;
  if (overflow <= 0) return;

  const oldest = await BudgetAdvice.find({ user: userId })
    .sort({ createdAt: 1 })
    .limit(overflow)
    .select("_id");
  const ids = oldest.map((doc) => doc._id);
  if (ids.length > 0) {
    await BudgetAdvice.deleteMany({ _id: { $in: ids } });
  }
}

export async function generateAndStoreAdvice(params: {
  userId: string;
  locale: "en" | "es";
  source: BudgetAdviceSource;
  subject?: AiAdvisorSubject | null;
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
  const isOnDemand = params.source === "on_demand";

  if (isOnDemand) {
    if (!params.subject) {
      throw new AdvisorServiceError(
        "Choose an advice subject before requesting on-demand advice",
        "subject_required"
      );
    }
    const onDemandUsed = await countOnDemandGenerationsThisWeek(
      params.userId,
      weekKey
    );
    if (onDemandUsed >= AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK) {
      throw new AdvisorServiceError(
        "Weekly on-demand advice limit reached. Try again next week.",
        "on_demand_limit"
      );
    }
  } else {
    const generationCount = await countGeneralGenerationsThisWeek(
      params.userId,
      weekKey
    );
    if (generationCount >= AI_ADVISOR_MAX_GENERATIONS_PER_WEEK) {
      throw new AdvisorServiceError(
        "Weekly advice generation limit reached. Try again next week.",
        "week_limit"
      );
    }
  }

  const snapshot = buildAdviceSnapshot(budget, categories, expenses);
  const snapshotHash = hashAdviceSnapshot(snapshot);
  const raw = await extractBudgetAdvice({
    snapshot,
    locale: params.locale,
    subject: isOnDemand ? params.subject : null,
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
    subject: isOnDemand ? params.subject : null,
  });

  await pruneStoredAdvice(params.userId);

  return { advice, snapshotHash, stale: false };
}

export class AdvisorServiceError extends Error {
  code:
    | "no_budget"
    | "no_categories"
    | "week_limit"
    | "on_demand_limit"
    | "subject_required"
    | "invalid_ai"
    | "stale"
    | "not_owner"
    | "not_found";

  constructor(message: string, code: AdvisorServiceError["code"]) {
    super(message);
    this.code = code;
    this.name = "AdvisorServiceError";
  }
}
