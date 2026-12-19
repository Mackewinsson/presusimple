import {
  DEBT_DIRECTION_I_OWE,
  type DebtDirection,
  type DebtKind,
  type DebtType,
} from "@/lib/constants/debt";
import { getDebtPaidAmount, invertDebtDirection } from "@/lib/debt/progress";
import {
  getDebtViewerRole,
  type DebtViewerRole,
} from "@/lib/debt/permissions";

export type SerializedDebt = {
  _id: string;
  name: string;
  kind: DebtKind;
  debtType: DebtType;
  direction: DebtDirection;
  viewerDirection: DebtDirection;
  originalAmount: number;
  remainingAmount: number;
  paidAmount: number;
  cyclePayment: number;
  linkedCategoryId: string | null;
  creditorLinkedCategoryId: string | null;
  ownerId: string;
  collaborator: {
    email: string;
    status: string;
    expiresAt: string | null;
  } | null;
  viewerRole: DebtViewerRole;
};

export function serializeDebt(
  debt: {
    _id: { toString(): string };
    name: string;
    kind: DebtKind;
    debtType: DebtType;
    direction: DebtDirection;
    originalAmount: number;
    remainingAmount: number;
    cyclePayment?: number;
    linkedCategoryId?: string | null;
    creditorLinkedCategoryId?: string | null;
    ownerId: { toString(): string };
    collaborator?: {
      email?: string;
      status?: string;
      expiresAt?: Date | string | null;
    } | null;
  },
  viewer: { id: string; email: string }
): SerializedDebt | null {
  const viewerRole = getDebtViewerRole(debt, viewer);
  if (!viewerRole) return null;

  const direction = debt.direction || DEBT_DIRECTION_I_OWE;
  const remainingAmount = Number(debt.remainingAmount) || 0;
  const originalAmount = Number(debt.originalAmount) || 0;

  return {
    _id: String(debt._id),
    name: debt.name,
    kind: debt.kind,
    debtType: debt.debtType,
    direction,
    viewerDirection: direction,
    originalAmount,
    remainingAmount,
    paidAmount: getDebtPaidAmount({ originalAmount, remainingAmount }),
    cyclePayment: Number(debt.cyclePayment) || 0,
    linkedCategoryId: debt.linkedCategoryId || null,
    creditorLinkedCategoryId: debt.creditorLinkedCategoryId || null,
    ownerId: String(debt.ownerId),
    collaborator: debt.collaborator?.email
      ? {
          email: debt.collaborator.email,
          status: debt.collaborator.status || "pending",
          expiresAt: debt.collaborator.expiresAt
            ? new Date(debt.collaborator.expiresAt).toISOString()
            : null,
        }
      : null,
    viewerRole,
  };
}
