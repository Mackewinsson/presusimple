import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import Category from "../../../models/Category";
import Budget from "../../../models/Budget";
import { buildExactNameRegex } from "@/lib/utils/normalizeName";
import {
  CATEGORY_TYPE_SAVINGS,
  CATEGORY_TYPE_STANDARD,
  isCategoryType,
  isLinkedMoneyCategory,
  sortCategoriesWithSavingsFirst,
} from "@/lib/constants/category-types";
import { migrateDebtCategoryCycleSpent } from "@/lib/debt/migrate-cycle-spent";

const DUPLICATE_CATEGORY_NAME_ERROR = "A category with this name already exists";
const SAVINGS_ALREADY_EXISTS_ERROR =
  "A savings category already exists for this budget";

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: Get categories
 *     description: Retrieve categories for a specific user or budget
 *     tags: [Categories]
 *     parameters:
 *       - in: query
 *         name: user
 *         schema:
 *           type: string
 *         description: User ID to filter categories
 *         example: "688250e72a4d1976843ee892"
 *       - in: query
 *         name: budget
 *         schema:
 *           type: string
 *         description: Budget ID to filter categories
 *         example: "688250e72a4d1976843ee893"
 *     responses:
 *       200:
 *         description: List of categories
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Category'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: "Internal server error"
 */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("user");
    const budgetId = searchParams.get("budget");

    if (userId) {
      // Get user's budget first
      const budget = await Budget.findOne({ user: userId }).sort({ createdAt: -1 });
      if (!budget) {
        return NextResponse.json([]);
      }

      // Get categories for this budget (using budgetId for backend logic)
      const categories = await Category.find({
        budgetId: budget._id,
      }).lean();
      await migrateDebtCategoryCycleSpent(categories);

      return NextResponse.json(sortCategoriesWithSavingsFirst(categories));
    } else if (budgetId) {
      // Get categories for a specific budget
      const budget = await Budget.findById(budgetId);
      if (!budget) {
        return NextResponse.json([]);
      }

      // Get categories for this budget (using budgetId for backend logic)
      const categories = await Category.find({
        budgetId: budget._id,
      }).lean();
      await migrateDebtCategoryCycleSpent(categories);

      return NextResponse.json(sortCategoriesWithSavingsFirst(categories));
    } else {
      // Get all categories (for admin purposes)
      const categories = await Category.find({}).lean();
      return NextResponse.json(sortCategoriesWithSavingsFirst(categories));
    }
  } catch (error) {
    console.error("Error fetching categories:", error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

// POST /api/categories - Create a new category
export async function POST(request: NextRequest) {
  try {
    await dbConnect();
    const body = await request.json();

    const { name, budgeted, budgetId, type: rawType, savingsPercent } = body;

    if (!name || budgeted === undefined || !budgetId) {
      return NextResponse.json(
        { error: "Missing required fields: name, budgeted, budgetId" },
        { status: 400 }
      );
    }

    if (budgeted < 0) {
      return NextResponse.json(
        { error: "Budgeted amount cannot be negative" },
        { status: 400 }
      );
    }

    const type = isCategoryType(rawType) ? rawType : CATEGORY_TYPE_STANDARD;
    if (isLinkedMoneyCategory(type)) {
      return NextResponse.json(
        { error: "Debt categories are created from the Debt section" },
        { status: 400 }
      );
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      return NextResponse.json(
        { error: "Category name cannot be empty" },
        { status: 400 }
      );
    }

    const duplicateCategory = await Category.findOne({
      budgetId,
      name: buildExactNameRegex(trimmedName),
    });

    if (duplicateCategory) {
      return NextResponse.json(
        { error: DUPLICATE_CATEGORY_NAME_ERROR },
        { status: 409 }
      );
    }

    if (type === CATEGORY_TYPE_SAVINGS) {
      const existingSavings = await Category.findOne({
        budgetId,
        type: CATEGORY_TYPE_SAVINGS,
      });
      if (existingSavings) {
        return NextResponse.json(
          { error: SAVINGS_ALREADY_EXISTS_ERROR },
          { status: 409 }
        );
      }
    }

    const maxOrderCategory = await Category.findOne({ budgetId })
      .sort({ order: -1 })
      .select("order")
      .lean() as { order?: number } | null;
    const nextOrder =
      type === CATEGORY_TYPE_SAVINGS
        ? -1
        : (maxOrderCategory?.order ?? -1) + 1;

    const normalizedPercent =
      type === CATEGORY_TYPE_SAVINGS &&
      typeof savingsPercent === "number" &&
      Number.isFinite(savingsPercent)
        ? Math.max(0, Math.min(100, savingsPercent))
        : null;

    const budgetedAmount =
      type === CATEGORY_TYPE_SAVINGS ? Math.floor(Number(budgeted)) : budgeted;

    if (type === CATEGORY_TYPE_SAVINGS && budgetedAmount < 1) {
      return NextResponse.json(
        { error: "Savings amount must be at least 1" },
        { status: 400 }
      );
    }

    const category = new Category({
      name: trimmedName,
      budgeted: budgetedAmount,
      plannedBudgeted: budgetedAmount,
      spent: 0,
      budgetId,
      order: nextOrder,
      type,
      savingsPercent: normalizedPercent,
    });

    const savedCategory = await category.save();

    // Update the budget's totalBudgeted to reflect the new category
    const budget = await Budget.findById(budgetId);

    if (!budget) {
      // Do not leave an orphan category (esp. savings) without a budget
      await Category.findByIdAndDelete(savedCategory._id);
      return NextResponse.json({ error: "Budget not found" }, { status: 404 });
    }

    try {
      const allCategories = await Category.find({
        budgetId: budget._id,
      });

      const totalBudgeted = allCategories.reduce(
        (sum, cat) => sum + cat.budgeted,
        0
      );

      const totalBudgetAmount = budget.totalBudgeted + budget.totalAvailable;
      const newTotalAvailable = Math.max(0, totalBudgetAmount - totalBudgeted);

      if (totalBudgeted > totalBudgetAmount) {
        await Category.findByIdAndDelete(savedCategory._id);
        return NextResponse.json(
          { error: "Budgeted amount exceeds available envelope" },
          { status: 400 }
        );
      }

      await Budget.findByIdAndUpdate(
        budget._id,
        {
          totalBudgeted,
          totalAvailable: newTotalAvailable,
        },
        { new: true }
      );
    } catch (updateError) {
      console.error("Error updating budget after category create:", updateError);
      await Category.findByIdAndDelete(savedCategory._id);
      return NextResponse.json(
        { error: "Failed to create category" },
        { status: 500 }
      );
    }

    return NextResponse.json(savedCategory, { status: 201 });
  } catch (error) {
    console.error("Error creating category:", error);
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}
