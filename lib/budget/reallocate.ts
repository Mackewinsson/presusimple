import Category from "@/models/Category";
import Budget from "@/models/Budget";
import {
  validateReallocations,
  type ReallocationValidationSuccess,
} from "@/lib/budget/reallocate-validate";

export {
  validateReallocations,
  type ReallocationInput,
  type CategoryState,
  type ReallocationValidationSuccess,
  type ReallocationValidationFailure,
  type ReallocationValidationResult,
} from "@/lib/budget/reallocate-validate";

/**
 * Applies validated reallocations to categories and budget totals.
 */
export async function applyReallocations(params: {
  budgetId: string;
  validation: ReallocationValidationSuccess;
}): Promise<void> {
  const { budgetId, validation } = params;

  for (const update of validation.updates) {
    if (update.previousBudgeted === update.newBudgeted) continue;
    await Category.findByIdAndUpdate(update.categoryId, {
      budgeted: update.newBudgeted,
      plannedBudgeted: update.newBudgeted,
    });
  }

  await Budget.findByIdAndUpdate(budgetId, {
    totalBudgeted: validation.nextTotalBudgeted,
    totalAvailable: validation.nextTotalAvailable,
  });
}
