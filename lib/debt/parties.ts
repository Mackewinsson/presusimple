import {
  DEBT_COLLAB_ACCEPTED,
} from "@/lib/constants/debt";

export function getDebtPartyIds(debt: {
  ownerId: { toString(): string };
  collaborator?: {
    user?: { toString(): string } | null;
    status?: string | null;
  } | null;
}): { debtorId: string; creditorId: string | null } {
  const ownerId = String(debt.ownerId);
  const collaboratorId = debt.collaborator?.user
    ? String(debt.collaborator.user)
    : null;
  const sharedAccepted =
    debt.collaborator?.status === DEBT_COLLAB_ACCEPTED && !!collaboratorId;

  return {
    debtorId: ownerId,
    creditorId: sharedAccepted ? collaboratorId : null,
  };
}
