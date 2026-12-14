import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import { requireAdvisorUser } from "@/lib/ai/advisor-access";
import {
  countGenerationsThisWeek,
  getAdviceByIdForUser,
  loadLiveBudgetContext,
  serializeAdvice,
} from "@/lib/ai/advisor-service";
import {
  buildAdviceSnapshot,
  getIsoWeekKey,
  hashAdviceSnapshot,
} from "@/lib/budget/advice-snapshot";
import { AI_ADVISOR_MAX_GENERATIONS_PER_WEEK } from "@/lib/constants/ai-advisor";

/**
 * @swagger
 * /api/ai/advisor/history/{id}:
 *   get:
 *     summary: Get one saved AI advice item with live snapshot context
 *     tags: [AI, Advisor]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await dbConnect();
    const auth = await requireAdvisorUser(request);
    if ("error" in auth) return auth.error;

    const { id } = await params;
    const advice = await getAdviceByIdForUser({
      userId: auth.userId,
      adviceId: id,
    });
    if (!advice) {
      return NextResponse.json({ error: "Advice not found" }, { status: 404 });
    }

    const ctx = await loadLiveBudgetContext(auth.userId);
    const weekKey = getIsoWeekKey();
    const generationsUsed = await countGenerationsThisWeek(auth.userId, weekKey);
    const generationsRemaining = Math.max(
      0,
      AI_ADVISOR_MAX_GENERATIONS_PER_WEEK - generationsUsed
    );

    if (!ctx) {
      return NextResponse.json({
        advice: serializeAdvice(advice),
        stale: true,
        generationsRemaining,
        isOwner: false,
        snapshot: null,
      });
    }

    const snapshot = buildAdviceSnapshot(
      ctx.budget,
      ctx.categories,
      ctx.expenses
    );
    const currentHash = hashAdviceSnapshot(snapshot);
    const stale =
      advice.budgetId.toString() !== ctx.budget._id.toString() ||
      advice.snapshotHash !== currentHash;

    return NextResponse.json({
      advice: serializeAdvice(advice),
      stale,
      generationsRemaining,
      isOwner: ctx.budget.user.toString() === auth.userId,
      snapshot: {
        envelopeTotal: snapshot.envelopeTotal,
        totalAvailable: snapshot.totalAvailable,
        totalBudgeted: snapshot.totalBudgeted,
        daysLeftInMonth: snapshot.daysLeftInMonth,
        categories: snapshot.categories,
      },
    });
  } catch (error) {
    console.error("Error in GET /api/ai/advisor/history/[id]:", error);
    return NextResponse.json(
      { error: "Failed to load advice" },
      { status: 500 }
    );
  }
}
