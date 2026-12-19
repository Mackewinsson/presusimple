import {
  DEBT_COLLAB_ACCEPTED,
  DEBT_COLLAB_PENDING,
  DEBT_VIEWER_COLLABORATOR,
  DEBT_VIEWER_INVITEE,
  DEBT_VIEWER_OWNER,
} from "@/lib/constants/debt";

export type DebtAccessDoc = {
  ownerId?: { toString(): string } | string | null;
  collaborator?: {
    user?: { toString(): string } | string | null;
    email?: string | null;
    status?: string | null;
  } | null;
};

export type DebtViewerRole =
  | typeof DEBT_VIEWER_OWNER
  | typeof DEBT_VIEWER_COLLABORATOR
  | typeof DEBT_VIEWER_INVITEE;

function idEquals(
  value: { toString(): string } | string | null | undefined,
  expected: string
): boolean {
  if (value == null) return false;
  return String(value) === expected;
}

export function getDebtViewerRole(
  debt: DebtAccessDoc,
  viewer: { id: string; email: string }
): DebtViewerRole | null {
  if (idEquals(debt.ownerId, viewer.id)) {
    return DEBT_VIEWER_OWNER;
  }

  const collaborator = debt.collaborator;
  if (!collaborator) return null;

  const emailMatch =
    typeof collaborator.email === "string" &&
    collaborator.email.toLowerCase() === viewer.email.toLowerCase();
  const userMatch = idEquals(collaborator.user, viewer.id);

  if (!emailMatch && !userMatch) return null;

  if (collaborator.status === DEBT_COLLAB_ACCEPTED) {
    return DEBT_VIEWER_COLLABORATOR;
  }
  if (collaborator.status === DEBT_COLLAB_PENDING) {
    return DEBT_VIEWER_INVITEE;
  }
  return null;
}

export function canViewDebtAmount(role: DebtViewerRole | null): boolean {
  return role === DEBT_VIEWER_OWNER || role === DEBT_VIEWER_COLLABORATOR;
}

export function canAdjustDebtAmount(role: DebtViewerRole | null): boolean {
  return role === DEBT_VIEWER_OWNER || role === DEBT_VIEWER_COLLABORATOR;
}

export function canManageDebt(role: DebtViewerRole | null): boolean {
  return role === DEBT_VIEWER_OWNER;
}
