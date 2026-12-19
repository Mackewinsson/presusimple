import Budget from "@/models/Budget";
import Category from "@/models/Category";

export async function recalculateBudgetTotals(budgetId: string) {
  const budget = await Budget.findById(budgetId);
  if (!budget) return null;

  const allCategories = await Category.find({ budgetId: budget._id });
  const totalBudgeted = allCategories.reduce(
    (sum, cat) => sum + (Number(cat.budgeted) || 0),
    0
  );
  const totalBudgetAmount = budget.totalBudgeted + budget.totalAvailable;
  const totalAvailable = Math.max(0, totalBudgetAmount - totalBudgeted);

  return Budget.findByIdAndUpdate(
    budget._id,
    { totalBudgeted, totalAvailable },
    { new: true }
  );
}
