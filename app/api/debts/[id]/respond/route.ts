import { NextRequest, NextResponse } from "next/server";
import { requireDebtSessionUser } from "@/lib/debt/access";
import {
  DEBT_COLLAB_ACCEPTED,
  DEBT_COLLAB_EXPIRED,
  DEBT_KIND_PERSONAL,
} from "@/lib/constants/debt";
import {
  debtViewer,
  findDebtForViewer,
  getAccessForDebt,
} from "@/lib/debt/access";
import {
  getInviteRespondError,
  inviteRespondErrorMessage,
} from "@/lib/debt/invitations";
import { serializeDebt } from "@/lib/debt/serialize";
import {
  findUserActiveBudget,
  syncDebtBudgetCategory,
} from "@/lib/debt/sync-budget-category";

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
    if (access.role !== "invitee" && access.role !== "collaborator") {
      const inviteError = getInviteRespondError(debt.collaborator);
      if (inviteError) {
        return NextResponse.json(
          { error: inviteRespondErrorMessage(inviteError) },
          { status: inviteError === "already_accepted" ? 409 : 410 }
        );
      }
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const inviteError = getInviteRespondError(debt.collaborator);
    if (inviteError === "expired" && debt.collaborator) {
      debt.collaborator.status = DEBT_COLLAB_EXPIRED;
      await debt.save();
    }
    if (inviteError) {
      return NextResponse.json(
        { error: inviteRespondErrorMessage(inviteError) },
        { status: inviteError === "already_accepted" ? 409 : 410 }
      );
    }
    if (access.role !== "invitee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const accept = body.accept === true;

    if (!accept) {
      debt.collaborator = null;
      debt.kind = DEBT_KIND_PERSONAL;
      await debt.save();
      return NextResponse.json({ message: "Invitation declined" });
    }

    const inviteeBudget = await findUserActiveBudget(String(auth.user._id));
    if (!inviteeBudget) {
      return NextResponse.json(
        { error: "An active budget is required to accept a shared debt" },
        { status: 400 }
      );
    }

    debt.collaborator = {
      user: auth.user._id,
      email: auth.email.toLowerCase(),
      status: DEBT_COLLAB_ACCEPTED,
      invitedAt: debt.collaborator?.invitedAt,
      expiresAt: debt.collaborator?.expiresAt,
    };
    try {
      await syncDebtBudgetCategory(debt);
    } catch (syncError) {
      const message =
        syncError instanceof Error
          ? syncError.message
          : "Failed to accept invitation";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json(
      serializeDebt(debt, debtViewer(auth.user, auth.email))
    );
  } catch (error) {
    console.error("Error responding to debt invitation:", error);
    return NextResponse.json(
      { error: "Failed to respond to invitation" },
      { status: 500 }
    );
  }
}
