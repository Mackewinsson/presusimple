import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import { isGeminiConfigured } from "@/lib/ai/config";
import { AIServiceError } from "@/lib/ai/errors";
import { aiServiceErrorResponse } from "@/lib/ai/route-errors";
import { requireAdvisorUser } from "@/lib/ai/advisor-access";
import {
  AdvisorServiceError,
  countGenerationsThisWeek,
  countOnDemandGenerationsThisWeek,
  generateAndStoreAdvice,
  getLatestAdviceForWeek,
  loadLiveBudgetContext,
  serializeAdvice,
} from "@/lib/ai/advisor-service";
import {
  buildAdviceSnapshot,
  getIsoWeekKey,
  hashAdviceSnapshot,
} from "@/lib/budget/advice-snapshot";
import {
  AI_ADVISOR_MAX_GENERATIONS_PER_WEEK,
  AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK,
} from "@/lib/constants/ai-advisor";
import { isAiAdvisorSubject } from "@/lib/constants/ai-advisor-subjects";

function parseLocale(value: string | null): "en" | "es" {
  return value === "es" ? "es" : "en";
}

/**
 * @swagger
 * /api/ai/advisor:
 *   get:
 *     summary: Get or generate weekly AI spending advice
 *     tags: [AI, Advisor]
 *   post:
 *     summary: Force-generate fresh AI spending advice
 *     tags: [AI, Advisor]
 */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    const auth = await requireAdvisorUser(request);
    if ("error" in auth) return auth.error;

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "AI service is not configured. Please contact support." },
        { status: 500 }
      );
    }

    const url = new URL(request.url);
    const fresh = url.searchParams.get("fresh") === "1";
    const locale = parseLocale(url.searchParams.get("locale"));

    const ctx = await loadLiveBudgetContext(auth.userId);
    if (!ctx) {
      return NextResponse.json({ error: "No budget found" }, { status: 404 });
    }

    const weekKey = getIsoWeekKey();
    const snapshot = buildAdviceSnapshot(ctx.budget, ctx.categories, ctx.expenses);
    const currentHash = hashAdviceSnapshot(snapshot);
    const generationsUsed = await countGenerationsThisWeek(auth.userId, weekKey);
    const generationsRemaining = Math.max(
      0,
      AI_ADVISOR_MAX_GENERATIONS_PER_WEEK - generationsUsed
    );

    if (!fresh) {
      const cached = await getLatestAdviceForWeek({
        userId: auth.userId,
        budgetId: ctx.budget._id.toString(),
        weekKey,
      });

      if (cached) {
        const stale = cached.snapshotHash !== currentHash;
        return NextResponse.json({
          advice: serializeAdvice(cached),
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
      }
    }

    try {
      const { advice } = await generateAndStoreAdvice({
        userId: auth.userId,
        locale,
        source: fresh ? "manual" : "auto",
      });

      const remaining = Math.max(0, generationsRemaining - 1);
      return NextResponse.json({
        advice: serializeAdvice(advice),
        stale: false,
        generationsRemaining: remaining,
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
      return mapGenerationError(error);
    }
  } catch (error) {
    console.error("Error in GET /api/ai/advisor:", error);
    return NextResponse.json(
      { error: "Failed to load AI advisor" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await dbConnect();
    const auth = await requireAdvisorUser(request);
    if ("error" in auth) return auth.error;

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "AI service is not configured. Please contact support." },
        { status: 500 }
      );
    }

    let locale: "en" | "es" = "en";
    let subject: string | null = null;
    try {
      const body = await request.json();
      locale = parseLocale(body?.locale ?? null);
      subject =
        typeof body?.subject === "string" && body.subject.trim()
          ? body.subject.trim()
          : null;
    } catch {
      locale = "en";
      subject = null;
    }

    const onDemand = Boolean(subject);
    if (onDemand && !isAiAdvisorSubject(subject)) {
      return NextResponse.json(
        { error: "Invalid advice subject" },
        { status: 400 }
      );
    }

    const ctx = await loadLiveBudgetContext(auth.userId);
    if (!ctx) {
      return NextResponse.json({ error: "No budget found" }, { status: 404 });
    }

    const weekKey = getIsoWeekKey();
    const generationsUsed = await countGenerationsThisWeek(auth.userId, weekKey);
    const generationsRemaining = Math.max(
      0,
      AI_ADVISOR_MAX_GENERATIONS_PER_WEEK - generationsUsed
    );
    const onDemandUsed = await countOnDemandGenerationsThisWeek(
      auth.userId,
      weekKey
    );
    const onDemandRemaining = Math.max(
      0,
      AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK - onDemandUsed
    );

    try {
      const snapshot = buildAdviceSnapshot(
        ctx.budget,
        ctx.categories,
        ctx.expenses
      );
      const { advice } = await generateAndStoreAdvice({
        userId: auth.userId,
        locale,
        source: onDemand ? "on_demand" : "manual",
        subject: onDemand && isAiAdvisorSubject(subject) ? subject : null,
      });

      return NextResponse.json({
        advice: serializeAdvice(advice),
        stale: false,
        generationsRemaining: onDemand
          ? generationsRemaining
          : Math.max(0, generationsRemaining - 1),
        onDemandRemaining: onDemand
          ? Math.max(0, onDemandRemaining - 1)
          : onDemandRemaining,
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
      return mapGenerationError(error);
    }
  } catch (error) {
    console.error("Error in POST /api/ai/advisor:", error);
    return NextResponse.json(
      { error: "Failed to generate AI advice" },
      { status: 500 }
    );
  }
}

function mapGenerationError(error: unknown): NextResponse {
  if (error instanceof AdvisorServiceError) {
    const status =
      error.code === "week_limit" || error.code === "on_demand_limit"
        ? 429
        : error.code === "no_budget" ||
            error.code === "no_categories" ||
            error.code === "subject_required"
          ? 400
          : 500;
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status }
    );
  }
  if (error instanceof AIServiceError) {
    return aiServiceErrorResponse(error);
  }
  console.error("Advisor generation error:", error);
  return NextResponse.json(
    { error: "AI service is temporarily unavailable. Please try again later." },
    { status: 500 }
  );
}
