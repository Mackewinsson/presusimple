import { NextRequest, NextResponse } from "next/server";
import { requireDebtSessionUser } from "@/lib/debt/access";
import {
  debtViewer,
  findDebtForViewer,
  getAccessForDebt,
} from "@/lib/debt/access";
import {
  applyDebtDelta,
  getMaxDebtIncrease,
  getMaxDebtPayment,
  toWholeUnits,
} from "@/lib/debt/progress";
import { serializeDebt } from "@/lib/debt/serialize";
import { recordDebtCycleAdjustment } from "@/lib/debt/cycle-expense";
import { syncDebtBudgetCategory } from "@/lib/debt/sync-budget-category";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireDebtSessionUser();
    if ("error" in auth) return auth.error;
    const { id } = await params;
    const debt = await findDebtForViewer(id);
    if (!debt) {
      return NextResponse.json({ error: "Debt not found" }, { status: 404 });
    }
    const access = getAccessForDebt(debt, auth.user, auth.email);
    if (!access.canAdjust) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const delta = toWholeUnits(body.delta);
    if (!delta) {
      return NextResponse.json(
        { error: "Adjustment amount is required" },
        { status: 400 }
      );
    }

    if (delta < 0 && Math.abs(delta) > getMaxDebtPayment(debt.remainingAmount)) {
      return NextResponse.json(
        { error: "Payment cannot exceed the remaining debt amount" },
        { status: 400 }
      );
    }
    if (
      delta > 0 &&
      delta >
        getMaxDebtIncrease({
          originalAmount: debt.originalAmount,
          remainingAmount: debt.remainingAmount,
        })
    ) {
      return NextResponse.json(
        { error: "Amount cannot exceed the original debt value" },
        { status: 400 }
      );
    }

    const next = applyDebtDelta({
      originalAmount: debt.originalAmount,
      remainingAmount: debt.remainingAmount,
      delta,
    });
    debt.originalAmount = next.originalAmount;
    debt.remainingAmount = next.remainingAmount;

    try {
      await syncDebtBudgetCategory(debt);
      await recordDebtCycleAdjustment({
        ownerId: String(debt.ownerId),
        debtName: debt.name,
        linkedCategoryId: debt.linkedCategoryId,
        delta,
      });
    } catch (syncError) {
      const message =
        syncError instanceof Error ? syncError.message : "Failed to adjust debt";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json(
      serializeDebt(debt, debtViewer(auth.user, auth.email))
    );
  } catch (error) {
    console.error("Error adjusting debt:", error);
    return NextResponse.json({ error: "Failed to adjust debt" }, { status: 500 });
  }
}
