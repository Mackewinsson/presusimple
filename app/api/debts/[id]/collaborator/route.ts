import { NextRequest, NextResponse } from "next/server";
import { requireDebtSessionUser } from "@/lib/debt/access";
import { DEBT_COLLAB_REVOKED, DEBT_KIND_PERSONAL } from "@/lib/constants/debt";
import {
  debtViewer,
  findDebtForViewer,
  getAccessForDebt,
} from "@/lib/debt/access";
import { serializeDebt } from "@/lib/debt/serialize";
import { syncDebtBudgetCategory } from "@/lib/debt/sync-budget-category";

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

    if (debt.collaborator) {
      debt.collaborator.status = DEBT_COLLAB_REVOKED;
    }
    debt.kind = DEBT_KIND_PERSONAL;
    try {
      await syncDebtBudgetCategory(debt);
    } catch (syncError) {
      const message =
        syncError instanceof Error
          ? syncError.message
          : "Failed to remove collaborator";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json(
      serializeDebt(debt, debtViewer(auth.user, auth.email))
    );
  } catch (error) {
    console.error("Error removing debt collaborator:", error);
    return NextResponse.json(
      { error: "Failed to remove collaborator" },
      { status: 500 }
    );
  }
}
