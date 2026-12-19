import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import Budget from "@/models/Budget";
import Category from "@/models/Category";
import Expense from "@/models/Expense";
import User from "@/models/User";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { clearCycleSavingsAndAccrueLifetime } from "@/lib/budget/clear-cycle-savings";
import {
  CATEGORY_TYPE_DEBT,
  CATEGORY_TYPE_RECEIVABLE,
  CATEGORY_TYPE_SAVINGS,
} from "@/lib/constants/category-types";

/**
 * @swagger
 * /api/budgets/reset:
 *   post:
 *     summary: Reset user's budget data
 *     description: >
 *       Save-and-reset for the single active budget. Clears expenses and spent,
 *       removes the savings category (no rollover of amount/percent), accrues
 *       that cycle's savings into User.lifetimeSavingsTotal, and keeps other
 *       category allocations.
 *     tags: [Budgets]
 *     security:
 *       - NextAuth: []
 *     responses:
 *       200:
 *         description: Budget data reset successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();

    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const userId = user._id;

    // Single active budget path (newest first) — matches client getBudget()
    const budget = await Budget.findOne({ user: userId }).sort({
      createdAt: -1,
    });
    if (!budget) {
      return NextResponse.json({ error: "Budget not found" }, { status: 404 });
    }

    // Snapshot categories before clearing savings / zeroing spent
    const categories = await Category.find({
      budgetId: budget._id,
    });

    const expenses = await Expense.find({ user: userId });

    const totalSpent = expenses.reduce((sum, expense) => {
      return (
        sum + (expense.type === "expense" ? expense.amount : -expense.amount)
      );
    }, 0);

    // Accrue lifetime savings and delete cycle savings (no amount/% carry-over)
    const savingsResult = await clearCycleSavingsAndAccrueLifetime({
      userId: String(userId),
      budgetId: String(budget._id),
    });

    // Reset remaining (non-savings) categories: spent → 0
    await Category.updateMany(
      {
        budgetId: budget._id,
        type: {
          $nin: [
            CATEGORY_TYPE_SAVINGS,
            CATEGORY_TYPE_DEBT,
            CATEGORY_TYPE_RECEIVABLE,
          ],
        },
      },
      { $set: { spent: 0 } }
    );

    await Expense.deleteMany({ user: userId });

    const remainingCategories = await Category.find({ budgetId: budget._id });
    const totalBudgetedFromCategories = remainingCategories.reduce(
      (sum, cat) => sum + cat.budgeted,
      0
    );

    // Preserve envelope size from pre-reset budget (before savings freed space)
    const totalBudgetAmount = budget.totalBudgeted + budget.totalAvailable;
    const newTotalBudgeted = totalBudgetedFromCategories;
    const newTotalAvailable = Math.max(
      0,
      totalBudgetAmount - totalBudgetedFromCategories
    );

    await Budget.findByIdAndUpdate(
      budget._id,
      {
        totalBudgeted: newTotalBudgeted,
        totalAvailable: newTotalAvailable,
      },
      { new: true }
    );

    const updatedBudget = await Budget.findById(budget._id);

    return NextResponse.json({
      message: "Budget reset successfully",
      savingsCleared: savingsResult.deletedCount > 0,
      cycleSavingsContribution: savingsResult.cycleContribution,
      lifetimeSavingsTotal: savingsResult.lifetimeSavingsTotal,
      savedData: {
        month: budget.month,
        year: budget.year,
        categories: categories.map((cat) => ({
          name: cat.name,
          budgeted: cat.budgeted,
          spent: cat.spent,
          type: cat.type,
        })),
        totalBudgeted:
          updatedBudget?.totalBudgeted || totalBudgetedFromCategories,
        totalSpent: totalSpent,
        expensesCount: expenses.length,
      },
    });
  } catch (error) {
    console.error("Error resetting budget:", error);
    return NextResponse.json(
      { error: "Failed to reset budget" },
      { status: 500 }
    );
  }
}
