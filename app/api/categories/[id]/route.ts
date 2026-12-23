import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import Category from "@/models/Category";
import Expense from "@/models/Expense";
import Budget from "@/models/Budget";
import { buildExactNameRegex } from "@/lib/utils/normalizeName";
import {
  isDebtCategory,
  isLinkedMoneyCategory,
} from "@/lib/constants/category-types";
import Debt from "@/models/Debt";
import { toMoneyAmount } from "@/lib/debt/progress";
import {
  buildCategoryBudgetAmounts,
  shouldApplyBudgetChangeToNext,
} from "@/lib/budget/planned-budget";

const DUPLICATE_CATEGORY_NAME_ERROR = "A category with this name already exists";

// PUT /api/categories/[id] - Update a category
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await dbConnect();
    const body = await request.json();

    const existingCategory = await Category.findById(id);
    if (!existingCategory) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    if (
      isLinkedMoneyCategory(existingCategory.type) &&
      !isDebtCategory(existingCategory.type)
    ) {
      return NextResponse.json(
        { error: "Update this item from the Debt section" },
        { status: 400 }
      );
    }

    const update: {
      name?: string;
      budgeted?: number;
      plannedBudgeted?: number;
      order?: number;
    } = {};
    if (body.name !== undefined) {
      const trimmedName = body.name.trim();
      if (!trimmedName) {
        return NextResponse.json(
          { error: "Category name cannot be empty" },
          { status: 400 }
        );
      }

      const duplicateCategory = await Category.findOne({
        budgetId: existingCategory.budgetId,
        _id: { $ne: id },
        name: buildExactNameRegex(trimmedName),
      });

      if (duplicateCategory) {
        return NextResponse.json(
          { error: DUPLICATE_CATEGORY_NAME_ERROR },
          { status: 409 }
        );
      }

      update.name = trimmedName;
    }
    if (body.budgeted !== undefined) {
      if (
        body.applyToNextBudget !== undefined &&
        typeof body.applyToNextBudget !== "boolean"
      ) {
        return NextResponse.json(
          { error: "applyToNextBudget must be a boolean" },
          { status: 400 }
        );
      }

      const amounts = buildCategoryBudgetAmounts({
        currentBudgeted: existingCategory.budgeted,
        currentPlannedBudgeted: existingCategory.plannedBudgeted,
        nextBudgeted: Number(body.budgeted),
        applyToNextBudget: shouldApplyBudgetChangeToNext(body.applyToNextBudget),
      });
      update.budgeted = amounts.budgeted;
      update.plannedBudgeted = amounts.plannedBudgeted;
    }
    if (body.order !== undefined) update.order = body.order;

    if (Object.keys(update).length === 0) {
      return NextResponse.json(
        { error: "At least one field required: name, budgeted, order" },
        { status: 400 }
      );
    }

    if (isDebtCategory(existingCategory.type) && existingCategory.debtId) {
      const debt = await Debt.findById(existingCategory.debtId);
      if (debt) {
        if (update.name) {
          const duplicateDebt = await Debt.findOne({
            ownerId: debt.ownerId,
            _id: { $ne: debt._id },
            name: buildExactNameRegex(update.name),
          });
          if (duplicateDebt) {
            return NextResponse.json(
              { error: "A debt with this name already exists" },
              { status: 409 }
            );
          }
          debt.name = update.name;
        }
        if (update.budgeted !== undefined) {
          debt.cyclePayment = toMoneyAmount(update.budgeted);
        }
        await debt.save();
      }
    }

    const updatedCategory = await Category.findByIdAndUpdate(
      id,
      update,
      { new: true, runValidators: true }
    );

    if (!updatedCategory) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    // Update the budget's totalBudgeted to reflect the updated category
    const budget = await Budget.findById(updatedCategory.budgetId);
    if (budget) {
      // Get all categories for this budget
      const allCategories = await Category.find({
        budgetId: budget._id,
      });
      
      // Calculate total budgeted from all categories
      const totalBudgeted = allCategories.reduce((sum, cat) => sum + cat.budgeted, 0);
      
      // Update budget totals
      const totalBudgetAmount = budget.totalBudgeted + budget.totalAvailable;
      await Budget.findByIdAndUpdate(budget._id, {
        totalBudgeted: totalBudgeted,
        totalAvailable: totalBudgetAmount - totalBudgeted,
      });
    }

    return NextResponse.json(updatedCategory);
  } catch (error) {
    console.error("Error updating category:", error);
    return NextResponse.json(
      { error: "Failed to update category" },
      { status: 500 }
    );
  }
}

// DELETE /api/categories/[id] - Delete a category
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await dbConnect();

    // Get the category before deleting to know its sectionId
    const categoryToDelete = await Category.findById(id);
    if (!categoryToDelete) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    if (isLinkedMoneyCategory(categoryToDelete.type)) {
      return NextResponse.json(
        { error: "Delete this item from the Debt section" },
        { status: 400 }
      );
    }

    const deletedCategory = await Category.findByIdAndDelete(id);

    if (!deletedCategory) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    // Also delete all expenses with this categoryId
    await Expense.deleteMany({ categoryId: id });

    // Update the budget's totalBudgeted to reflect the deleted category
    const budget = await Budget.findById(categoryToDelete.budgetId);
    if (budget) {
      // Get all remaining categories for this budget
      const allCategories = await Category.find({
        budgetId: budget._id,
      });
      
      // Calculate total budgeted from remaining categories
      const totalBudgeted = allCategories.reduce((sum, cat) => sum + cat.budgeted, 0);
      
      // Update budget totals
      const totalBudgetAmount = budget.totalBudgeted + budget.totalAvailable;
      await Budget.findByIdAndUpdate(budget._id, {
        totalBudgeted: totalBudgeted,
        totalAvailable: totalBudgetAmount - totalBudgeted,
      });
    }

    return NextResponse.json({ message: "Category deleted successfully" });
  } catch (error) {
    console.error("Error deleting category:", error);
    return NextResponse.json(
      { error: "Failed to delete category" },
      { status: 500 }
    );
  }
}
