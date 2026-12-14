import Category from "@/models/Category";
import User from "@/models/User";
import { CATEGORY_TYPE_SAVINGS } from "@/lib/constants/category-types";
import {
  addToLifetimeTotal,
  cycleSavingsContribution,
} from "@/lib/budget/lifetime-savings";

/**
 * On budget-cycle reset (single active budget):
 * - Accrue the cycle's savings budgeted amount into User.lifetimeSavingsTotal
 * - Delete savings categories (no rollover of amount or percent)
 *
 * Caller is responsible for recomputing Budget totals from remaining categories.
 */
export async function clearCycleSavingsAndAccrueLifetime(params: {
  userId: string;
  budgetId: string;
}): Promise<{
  cycleContribution: number;
  lifetimeSavingsTotal: number;
  deletedCount: number;
}> {
  const { userId, budgetId } = params;

  const savingsCategories = await Category.find({
    budgetId,
    type: CATEGORY_TYPE_SAVINGS,
  });

  const cycleContribution = cycleSavingsContribution(savingsCategories);
  const deletedIds = savingsCategories.map((c) => c._id);

  if (deletedIds.length > 0) {
    await Category.deleteMany({ _id: { $in: deletedIds } });
  }

  const user = await User.findById(userId);
  const lifetimeSavingsTotal = addToLifetimeTotal(
    user?.lifetimeSavingsTotal,
    cycleContribution
  );

  if (user) {
    user.lifetimeSavingsTotal = lifetimeSavingsTotal;
    await user.save();
  }

  return {
    cycleContribution,
    lifetimeSavingsTotal,
    deletedCount: deletedIds.length,
  };
}
