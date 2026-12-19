import { NextRequest, NextResponse } from "next/server";
import { requireDebtSessionUser } from "@/lib/debt/access";
import User from "@/models/User";
import {
  DEBT_COLLAB_PENDING,
  DEBT_KIND_SHARED,
  isDebtDirection,
} from "@/lib/constants/debt";
import {
  debtViewer,
  findDebtForViewer,
  getAccessForDebt,
  ownerCanShareDebts,
} from "@/lib/debt/access";
import { serializeDebt } from "@/lib/debt/serialize";
import { buildInviteExpiry } from "@/lib/debt/invitations";
import {
  DEBT_COLLAB_ACCEPTED,
  DEBT_COLLAB_PENDING as PENDING_STATUS,
} from "@/lib/constants/debt";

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
    if (!access.canManage) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (!ownerCanShareDebts(auth.user)) {
      return NextResponse.json(
        { error: "Sharing debts requires Pro" },
        { status: 403 }
      );
    }
    if (
      debt.collaborator?.email &&
      (debt.collaborator.status === DEBT_COLLAB_PENDING ||
        debt.collaborator.status === DEBT_COLLAB_ACCEPTED)
    ) {
      return NextResponse.json(
        { error: "This debt already has a collaborator" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const email =
      typeof body.email === "string" ? body.email.toLowerCase().trim() : "";
    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }
    if (email === auth.email.toLowerCase()) {
      return NextResponse.json(
        { error: "You cannot share a debt with yourself" },
        { status: 400 }
      );
    }
    const invitedUser = await User.findOne({ email });
    if (!invitedUser) {
      return NextResponse.json(
        { error: "That person needs a SinFuga account" },
        { status: 404 }
      );
    }

    debt.kind = DEBT_KIND_SHARED;
    if (isDebtDirection(body.direction)) {
      debt.direction = body.direction;
    }
    const invitedAt = new Date();
    debt.collaborator = {
      user: invitedUser._id,
      email,
      status: DEBT_COLLAB_PENDING,
      invitedAt,
      expiresAt: buildInviteExpiry(invitedAt),
    };
    await debt.save();

    return NextResponse.json(
      serializeDebt(debt, debtViewer(auth.user, auth.email))
    );
  } catch (error) {
    console.error("Error inviting debt collaborator:", error);
    return NextResponse.json(
      { error: "Failed to invite collaborator" },
      { status: 500 }
    );
  }
}
