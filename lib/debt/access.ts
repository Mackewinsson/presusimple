import { NextResponse } from "next/server";
import Debt from "@/models/Debt";
import { hasAccess } from "@/lib/userAccess";
import {
  canAdjustDebtAmount,
  canManageDebt,
  canViewDebtAmount,
  getDebtViewerRole,
} from "@/lib/debt/permissions";
import type { IUser } from "@/models/User";
import { requireSessionUser } from "@/lib/auth/session-user";
import { isDebtFeatureEnabledForUser } from "@/lib/debt/feature-access-server";

export async function requireDebtSessionUser() {
  const auth = await requireSessionUser();
  if ("error" in auth) return auth;
  const enabled = await isDebtFeatureEnabledForUser(auth.user);
  if (!enabled) {
    return {
      error: NextResponse.json(
        { error: "Debt feature is disabled" },
        { status: 403 }
      ),
    };
  }
  return auth;
}

export async function findDebtForViewer(debtId: string) {
  return Debt.findById(debtId);
}

export function debtViewer(user: IUser, email: string) {
  return { id: String(user._id), email };
}

export function forbidUnless(
  allowed: boolean,
  message = "Forbidden"
): NextResponse | null {
  if (allowed) return null;
  return NextResponse.json({ error: message }, { status: 403 });
}

export function getAccessForDebt(
  debt: Parameters<typeof getDebtViewerRole>[0],
  user: IUser,
  email: string
) {
  const role = getDebtViewerRole(debt, debtViewer(user, email));
  return {
    role,
    canView: canViewDebtAmount(role) || role === "invitee",
    canSeeAmount: canViewDebtAmount(role),
    canAdjust: canAdjustDebtAmount(role),
    canManage: canManageDebt(role),
  };
}

export function ownerCanShareDebts(user: IUser): boolean {
  return hasAccess(user, "sharedBudgets");
}
