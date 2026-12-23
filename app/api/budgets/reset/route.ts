import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import Budget from "@/models/Budget";
import Category from "@/models/Category";
import Expense from "@/models/Expense";
import User from "@/models/User";
import Debt from "@/models/Debt";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { clearCycleSavingsAndAccrueLifetime } from "@/lib/budget/clear-cycle-savings";
import {
  CATEGORY_TYPE_DEBT,
  CATEGORY_TYPE_RECEIVABLE,
  CATEGORY_TYPE_SAVINGS,
} from "@/lib/constants/category-types";
import { resolveResetBudgeted } from "@/lib/budget/planned-budget";

/**
 * @swagger
 * /api/budgets/reset:
 *   post:
 *     summary: Reset user's budget data
 *     description: >
 *       Save-and-reset for the single active budget. Clears expenses and spent,
 *       removes the savings category (no rollover of amount/percent), accrues
 *       that cycle's savings into User.lifetimeSavingsTotal, and restores each
 *       remaining category to its planned amount for the next cycle.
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

    // Reset remaining categories: spent → 0, budgeted → planned amount.
    // Period-only overspend fixes keep the previous planned amount; fixes that
    // also apply to the next budget persist the new amount.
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
    let totalBudgetedFromCategories = 0;
    for (const category of remainingCategories) {
      if (category.type === CATEGORY_TYPE_SAVINGS) {
        totalBudgetedFromCategories += category.budgeted;
        continue;
      }
      // Debt and receivable rows keep the cycle allocation across resets.
      // Spent is this budget's payments, so it starts over with the new cycle.
      // Paid-off debts stop reserving money for the next cycle.
      if (
        category.type === CATEGORY_TYPE_DEBT ||
        category.type === CATEGORY_TYPE_RECEIVABLE
      ) {
        let nextBudgeted = category.budgeted;
        if (category.type === CATEGORY_TYPE_DEBT && category.debtId) {
          const debt = await Debt.findById(category.debtId);
          if (!debt || Number(debt.remainingAmount) <= 0) {
            nextBudgeted = 0;
            if (debt && Number(debt.cyclePayment) !== 0) {
              debt.cyclePayment = 0;
              await debt.save();
            }
          }
        }
        if (category.spent !== 0 || category.budgeted !== nextBudgeted) {
          await Category.findByIdAndUpdate(category._id, {
            spent: 0,
            budgeted: nextBudgeted,
            plannedBudgeted: nextBudgeted,
          });
        }
        totalBudgetedFromCategories += nextBudgeted;
        continue;
      }
      const plannedBudgeted = resolveResetBudgeted(category);
      if (
        category.budgeted !== plannedBudgeted ||
        category.plannedBudgeted !== plannedBudgeted
      ) {
        await Category.findByIdAndUpdate(category._id, {
          budgeted: plannedBudgeted,
          plannedBudgeted,
          spent: 0,
        });
      }
      totalBudgetedFromCategories += plannedBudgeted;
    }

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
