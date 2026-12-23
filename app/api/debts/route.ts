import { NextRequest, NextResponse } from "next/server";
import { requireDebtSessionUser } from "@/lib/debt/access";
import Debt from "@/models/Debt";
import User from "@/models/User";
import {
  DEBT_COLLAB_PENDING,
  DEBT_DIRECTION_I_OWE,
  DEBT_KIND_PERSONAL,
  DEBT_KIND_SHARED,
  DEBT_TYPE_OTHER,
  isDebtDirection,
  isDebtType,
} from "@/lib/constants/debt";
import { serializeDebt } from "@/lib/debt/serialize";
import { DEBT_COLLAB_EXPIRED, DEBT_COLLAB_PENDING as PENDING } from "@/lib/constants/debt";
import { isInviteExpired } from "@/lib/debt/invitations";
import { toMoneyAmount } from "@/lib/debt/progress";
import {
  findUserActiveBudget,
  syncDebtBudgetCategory,
} from "@/lib/debt/sync-budget-category";
import { ownerCanShareDebts } from "@/lib/debt/access";
import { buildInviteExpiry } from "@/lib/debt/invitations";
import { buildExactNameRegex } from "@/lib/utils/normalizeName";

/**
 * @swagger
 * /api/debts:
 *   get:
 *     summary: List debts for the signed-in user
 *     tags: [Debts]
 *   post:
 *     summary: Create a debt
 *     tags: [Debts]
 */
export async function GET() {
  try {
    const auth = await requireDebtSessionUser();
    if ("error" in auth) return auth.error;

    const debts = await Debt.find({
      $or: [
        { ownerId: auth.user._id },
        { "collaborator.user": auth.user._id },
        { "collaborator.email": auth.email.toLowerCase() },
      ],
    }).sort({ createdAt: -1 });

    const viewer = { id: String(auth.user._id), email: auth.email };
    for (const debt of debts) {
      if (
        debt.collaborator?.status === DEBT_COLLAB_PENDING &&
        isInviteExpired(debt.collaborator.expiresAt)
      ) {
        debt.collaborator.status = DEBT_COLLAB_EXPIRED;
        await debt.save();
      }
    }
    return NextResponse.json(
      debts
        .map((debt) => serializeDebt(debt, viewer))
        .filter((debt): debt is NonNullable<typeof debt> => !!debt)
    );
  } catch (error) {
    console.error("Error listing debts:", error);
    return NextResponse.json({ error: "Failed to list debts" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireDebtSessionUser();
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const originalAmount = toMoneyAmount(body.originalAmount);
    const cyclePayment =
      body.cyclePayment === undefined || body.cyclePayment === null || body.cyclePayment === ""
        ? 0
        : toMoneyAmount(body.cyclePayment);
    const debtType = isDebtType(body.debtType) ? body.debtType : DEBT_TYPE_OTHER;
    const shareEmail =
      typeof body.shareEmail === "string" ? body.shareEmail.toLowerCase().trim() : "";
    const wantsShare = !!shareEmail;
    const direction = isDebtDirection(body.direction)
      ? body.direction
      : DEBT_DIRECTION_I_OWE;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (originalAmount <= 0) {
      return NextResponse.json(
        { error: "Original amount must be greater than 0" },
        { status: 400 }
      );
    }
    if (cyclePayment <= 0) {
      return NextResponse.json(
        { error: "Amount for this budget is required" },
        { status: 400 }
      );
    }

    const activeBudget = await findUserActiveBudget(String(auth.user._id));
    if (!activeBudget) {
      return NextResponse.json(
        { error: "An active budget is required to create a debt" },
        { status: 400 }
      );
    }

    const duplicate = await Debt.findOne({
      ownerId: auth.user._id,
      name: buildExactNameRegex(name),
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A debt with this name already exists" },
        { status: 409 }
      );
    }

    let collaborator = null;
    if (wantsShare) {
      if (!ownerCanShareDebts(auth.user)) {
        return NextResponse.json(
          { error: "Sharing debts requires Pro" },
          { status: 403 }
        );
      }
      if (shareEmail === auth.email.toLowerCase()) {
        return NextResponse.json(
          { error: "You cannot share a debt with yourself" },
          { status: 400 }
        );
      }
      const invitedUser = await User.findOne({ email: shareEmail });
      if (!invitedUser) {
        return NextResponse.json(
          { error: "That person needs a SinFuga account" },
          { status: 404 }
        );
      }
      const invitedAt = new Date();
      collaborator = {
        user: invitedUser._id,
        email: shareEmail,
        status: DEBT_COLLAB_PENDING,
        invitedAt,
        expiresAt: buildInviteExpiry(invitedAt),
      };
    }

    const debt = await Debt.create({
      ownerId: auth.user._id,
      name,
      kind: wantsShare ? DEBT_KIND_SHARED : DEBT_KIND_PERSONAL,
      debtType,
      direction: DEBT_DIRECTION_I_OWE,
      originalAmount,
      remainingAmount: originalAmount,
      cyclePayment,
      collaborator,
    });

    try {
      await syncDebtBudgetCategory(debt);
    } catch (syncError) {
      await Debt.findByIdAndDelete(debt._id);
      const message =
        syncError instanceof Error ? syncError.message : "Failed to create debt";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const serialized = serializeDebt(debt, {
      id: String(auth.user._id),
      email: auth.email,
    });
    return NextResponse.json(serialized, { status: 201 });
  } catch (error) {
    console.error("Error creating debt:", error);
    return NextResponse.json({ error: "Failed to create debt" }, { status: 500 });
  }
}
