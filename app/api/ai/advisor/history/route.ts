import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import { requireAdvisorUser } from "@/lib/ai/advisor-access";
import {
  countAdviceBySubject,
  countGenerationsThisWeek,
  countOnDemandGenerationsThisWeek,
  listAdviceForUser,
  loadLiveBudgetContext,
  serializeAdvice,
} from "@/lib/ai/advisor-service";
import { getIsoWeekKey } from "@/lib/budget/advice-snapshot";
import {
  AI_ADVISOR_MAX_GENERATIONS_PER_WEEK,
  AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK,
} from "@/lib/constants/ai-advisor";

/**
 * @swagger
 * /api/ai/advisor/history:
 *   get:
 *     summary: List saved AI spending advice for the current user
 *     tags: [AI, Advisor]
 */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    const auth = await requireAdvisorUser(request);
    if ("error" in auth) return auth.error;

    const url = new URL(request.url);
    const limitParam = Number(url.searchParams.get("limit") || "30");
    const items = await listAdviceForUser({
      userId: auth.userId,
      limit: Number.isFinite(limitParam) ? limitParam : 30,
    });

    const weekKey = getIsoWeekKey();
    const generationsUsed = await countGenerationsThisWeek(auth.userId, weekKey);
    const onDemandUsed = await countOnDemandGenerationsThisWeek(
      auth.userId,
      weekKey
    );
    const ctx = await loadLiveBudgetContext(auth.userId);
    const subjectCounts = await countAdviceBySubject(auth.userId);

    return NextResponse.json({
      items: items.map(serializeAdvice),
      generationsRemaining: Math.max(
        0,
        AI_ADVISOR_MAX_GENERATIONS_PER_WEEK - generationsUsed
      ),
      onDemandRemaining: Math.max(
        0,
        AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK - onDemandUsed
      ),
      subjectCounts,
      isOwner: ctx ? ctx.budget.user.toString() === auth.userId : false,
      hasBudget: Boolean(ctx),
    });
  } catch (error) {
    console.error("Error in GET /api/ai/advisor/history:", error);
    return NextResponse.json(
      { error: "Failed to load advice history" },
      { status: 500 }
    );
  }
}
