import Category from "@/models/Category";
import Budget from "@/models/Budget";
import { CATEGORY_TYPE_SAVINGS } from "@/lib/constants/category-types";
import {
  clampSavingsAmount,
  savingsAmountFromPercent,
} from "@/lib/budget/savings-amount";

/**
 * When the budget envelope changes, keep the savings category at its stored
 * percentage of the total (whole currency units, same budget currency).
 */
export async function recalculateSavingsForEnvelope(params: {
  budgetId: string;
  envelopeTotal: number;
}): Promise<{
  updated: boolean;
  savingsBudgeted?: number;
  totalBudgeted?: number;
  totalAvailable?: number;
}> {
  const { budgetId, envelopeTotal } = params;
  const savings = await Category.findOne({
    budgetId,
    type: CATEGORY_TYPE_SAVINGS,
  });

  if (!savings || savings.savingsPercent == null) {
    return { updated: false };
  }

  const others = await Category.find({
    budgetId,
    type: { $ne: CATEGORY_TYPE_SAVINGS },
  });
  const otherBudgeted = others.reduce((sum, c) => sum + c.budgeted, 0);
  const target = savingsAmountFromPercent(
    envelopeTotal,
    savings.savingsPercent
  );
  const nextBudgeted = clampSavingsAmount({
    target,
    spent: savings.spent ?? 0,
    envelopeTotal,
    otherCategoriesBudgeted: otherBudgeted,
  });

  if (nextBudgeted === savings.budgeted) {
    const totalBudgeted = otherBudgeted + nextBudgeted;
    return {
      updated: false,
      savingsBudgeted: nextBudgeted,
      totalBudgeted,
      totalAvailable: Math.max(0, envelopeTotal - totalBudgeted),
    };
  }

  await Category.findByIdAndUpdate(savings._id, {
    budgeted: nextBudgeted,
    plannedBudgeted: nextBudgeted,
  });

  const totalBudgeted = otherBudgeted + nextBudgeted;
  const totalAvailable = Math.max(0, envelopeTotal - totalBudgeted);

  await Budget.findByIdAndUpdate(budgetId, {
    totalBudgeted,
    totalAvailable,
  });

  return {
    updated: true,
    savingsBudgeted: nextBudgeted,
    totalBudgeted,
    totalAvailable,
  };
}
