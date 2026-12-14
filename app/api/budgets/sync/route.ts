import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import Budget from "@/models/Budget";
import Category from "@/models/Category";
import User from "@/models/User";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();

    // Get the user ID directly from the database
    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const userId = user._id;

    // Get the current budget for the user
    const budget = await Budget.findOne({ user: userId }).sort({ createdAt: -1 });
    if (!budget) {
      return NextResponse.json({ error: "Budget not found" }, { status: 404 });
    }

    // Get all categories for this budget
    const categories = await Category.find({
      budgetId: budget._id,
    });

    // Calculate total budgeted from categories
    const totalBudgeted = categories.reduce((sum, cat) => sum + cat.budgeted, 0);

    // Update budget totals
    const totalBudgetAmount = budget.totalBudgeted + budget.totalAvailable;
    await Budget.findByIdAndUpdate(budget._id, {
      totalBudgeted: totalBudgeted,
      totalAvailable: totalBudgetAmount - totalBudgeted,
    });

    // Get the updated budget
    const updatedBudget = await Budget.findById(budget._id);

    return NextResponse.json({
      message: "Budget totals synced successfully",
      budget: updatedBudget,
      categories: categories,
      totalBudgeted: totalBudgeted,
    });
  } catch (error) {
    console.error("Error syncing budget totals:", error);
    return NextResponse.json(
      { error: "Failed to sync budget totals" },
      { status: 500 }
    );
  }
} 