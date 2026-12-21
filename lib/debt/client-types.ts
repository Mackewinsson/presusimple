import type {
  DebtDirection,
  DebtKind,
  DebtType,
} from "@/lib/constants/debt";

export type DebtViewerRole = "owner" | "collaborator" | "invitee";

export interface Debt {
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
}

export interface CreateDebtInput {
  name: string;
  originalAmount: number;
  cyclePayment?: number;
  debtType?: DebtType;
  shareEmail?: string;
}
