import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import { requireAdvisorUser } from "@/lib/ai/advisor-access";
import {
  loadLiveBudgetContext,
  serializeAdvice,
} from "@/lib/ai/advisor-service";
import BudgetAdvice from "@/models/BudgetAdvice";
import {
  buildAdviceSnapshot,
  hashAdviceSnapshot,
} from "@/lib/budget/advice-snapshot";
import { applyReallocations } from "@/lib/budget/reallocate";
import { validateReallocations } from "@/lib/budget/reallocate-validate";

/**
 * @swagger
 * /api/ai/advisor/apply:
 *   post:
 *     summary: Apply AI advisor reallocations to the live budget
 *     tags: [AI, Advisor]
 */
export async function POST(request: NextRequest) {
  try {
    await dbConnect();
    const auth = await requireAdvisorUser(request);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const adviceId = body?.adviceId;
    if (!adviceId || typeof adviceId !== "string") {
      return NextResponse.json(
        { error: "adviceId is required" },
        { status: 400 }
      );
    }

    const advice = await BudgetAdvice.findById(adviceId);
    if (!advice || advice.user.toString() !== auth.userId) {
      return NextResponse.json({ error: "Advice not found" }, { status: 404 });
    }

    const ctx = await loadLiveBudgetContext(auth.userId);
    if (!ctx) {
      return NextResponse.json({ error: "No budget found" }, { status: 404 });
    }

    if (ctx.budget.user.toString() !== auth.userId) {
      return NextResponse.json(
        { error: "Only the budget owner can apply reallocations" },
        { status: 403 }
      );
    }

    if (advice.budgetId.toString() !== ctx.budget._id.toString()) {
      return NextResponse.json(
        { error: "Advice does not match the current budget" },
        { status: 400 }
      );
    }

    const snapshot = buildAdviceSnapshot(
      ctx.budget,
      ctx.categories,
      ctx.expenses
    );
    const currentHash = hashAdviceSnapshot(snapshot);
    if (advice.snapshotHash !== currentHash) {
      return NextResponse.json(
        {
          error:
            "Your budget changed since this advice was generated. Please refresh advice and try again.",
          code: "stale",
        },
        { status: 409 }
      );
    }

    if (!advice.reallocations?.length) {
      return NextResponse.json(
        { error: "This advice has no reallocations to apply" },
        { status: 400 }
      );
    }

    const validation = validateReallocations({
      categories: snapshot.categories.map((c) => ({
        id: c.id,
        name: c.name,
        budgeted: c.budgeted,
        spent: c.spent,
      })),
      totalBudgeted: snapshot.totalBudgeted,
      totalAvailable: snapshot.totalAvailable,
      reallocations: advice.reallocations.map(
        (r: { categoryId: string; newBudgeted: number }) => ({
          categoryId: r.categoryId,
          newBudgeted: r.newBudgeted,
        })
      ),
    });

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    await applyReallocations({
      budgetId: ctx.budget._id.toString(),
      validation,
    });

    advice.appliedAt = new Date();
    await advice.save();

    return NextResponse.json({
      message: "Budget reallocations applied",
      advice: serializeAdvice(advice),
      result: {
        totalBudgeted: validation.nextTotalBudgeted,
        totalAvailable: validation.nextTotalAvailable,
        updates: validation.updates,
      },
    });
  } catch (error) {
    console.error("Error in POST /api/ai/advisor/apply:", error);
    return NextResponse.json(
      { error: "Failed to apply reallocations" },
      { status: 500 }
    );
  }
}
