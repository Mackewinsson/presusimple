import { NextRequest, NextResponse } from "next/server";
import { requireDebtSessionUser } from "@/lib/debt/access";
import {
  DEBT_DIRECTION_I_OWE,
  isDebtDirection,
  isDebtType,
} from "@/lib/constants/debt";
import {
  debtViewer,
  findDebtForViewer,
  getAccessForDebt,
} from "@/lib/debt/access";
import { serializeDebt } from "@/lib/debt/serialize";
import { toMoneyAmount } from "@/lib/debt/progress";
import {
  removeDebtBudgetCategory,
  syncDebtBudgetCategory,
} from "@/lib/debt/sync-budget-category";
import { buildExactNameRegex } from "@/lib/utils/normalizeName";
import Debt from "@/models/Debt";

export async function GET(
  _request: NextRequest,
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
    if (!access.canView) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json(
      serializeDebt(debt, debtViewer(auth.user, auth.email))
    );
  } catch (error) {
    console.error("Error getting debt:", error);
    return NextResponse.json({ error: "Failed to get debt" }, { status: 500 });
  }
}

export async function PATCH(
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
    if (!access.canManage) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    if (typeof body.name === "string") {
      const name = body.name.trim();
      if (!name) {
        return NextResponse.json({ error: "Name is required" }, { status: 400 });
      }
      const duplicate = await Debt.findOne({
        ownerId: auth.user._id,
        _id: { $ne: debt._id },
        name: buildExactNameRegex(name),
      });
      if (duplicate) {
        return NextResponse.json(
          { error: "A debt with this name already exists" },
          { status: 409 }
        );
      }
      debt.name = name;
    }
    if (body.debtType !== undefined) {
      if (!isDebtType(body.debtType)) {
        return NextResponse.json({ error: "Invalid debt type" }, { status: 400 });
      }
      debt.debtType = body.debtType;
    }
    debt.direction = DEBT_DIRECTION_I_OWE;
    if (body.cyclePayment !== undefined) {
      const cyclePayment =
        body.cyclePayment === null || body.cyclePayment === ""
          ? 0
          : toMoneyAmount(body.cyclePayment);
      if (cyclePayment < 0) {
        return NextResponse.json(
          { error: "Monthly payment cannot be negative" },
          { status: 400 }
        );
      }
      debt.cyclePayment = cyclePayment;
    }
    if (body.originalAmount !== undefined) {
      const originalAmount = toMoneyAmount(body.originalAmount);
      if (originalAmount <= 0) {
        return NextResponse.json(
          { error: "Original amount must be greater than 0" },
          { status: 400 }
        );
      }
      const paid = Math.max(
        0,
        toMoneyAmount(debt.originalAmount) - toMoneyAmount(debt.remainingAmount)
      );
      if (originalAmount < paid) {
        return NextResponse.json(
          { error: "Original amount cannot be below payments already made" },
          { status: 400 }
        );
      }
      debt.originalAmount = originalAmount;
      debt.remainingAmount = Math.max(0, toMoneyAmount(originalAmount - paid));
    }

    try {
      await syncDebtBudgetCategory(debt);
    } catch (syncError) {
      const message =
        syncError instanceof Error ? syncError.message : "Failed to update debt";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json(
      serializeDebt(debt, debtViewer(auth.user, auth.email))
    );
  } catch (error) {
    console.error("Error updating debt:", error);
    return NextResponse.json({ error: "Failed to update debt" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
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
    if (!access.canManage) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await removeDebtBudgetCategory(debt);
    await debt.deleteOne();
    return NextResponse.json({ message: "Debt deleted" });
  } catch (error) {
    console.error("Error deleting debt:", error);
    return NextResponse.json({ error: "Failed to delete debt" }, { status: 500 });
  }
}
