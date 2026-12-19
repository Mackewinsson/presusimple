import {
  DEBT_COLLAB_ACCEPTED,
  DEBT_COLLAB_EXPIRED,
  DEBT_COLLAB_PENDING,
  DEBT_COLLAB_REVOKED,
  DEBT_INVITE_TTL_DAYS,
} from "@/lib/constants/debt";

export function buildInviteExpiry(from = new Date()): Date {
  const expiresAt = new Date(from);
  expiresAt.setDate(expiresAt.getDate() + DEBT_INVITE_TTL_DAYS);
  return expiresAt;
}

export function isInviteExpired(
  expiresAt?: Date | string | null,
  now = new Date()
): boolean {
  if (!expiresAt) return false;
  const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(expiry.getTime())) return false;
  return expiry.getTime() <= now.getTime();
}

export type InviteRespondError =
  | "already_accepted"
  | "revoked"
  | "expired"
  | "not_pending";

export function getInviteRespondError(collaborator?: {
  status?: string | null;
  expiresAt?: Date | string | null;
} | null): InviteRespondError | null {
  if (!collaborator) return "revoked";
  if (collaborator.status === DEBT_COLLAB_ACCEPTED) return "already_accepted";
  if (collaborator.status === DEBT_COLLAB_REVOKED) return "revoked";
  if (
    collaborator.status === DEBT_COLLAB_EXPIRED ||
    isInviteExpired(collaborator.expiresAt)
  ) {
    return "expired";
  }
  if (collaborator.status !== DEBT_COLLAB_PENDING) return "not_pending";
  return null;
}

export function inviteRespondErrorMessage(code: InviteRespondError): string {
  switch (code) {
    case "already_accepted":
      return "Invitation already accepted";
    case "revoked":
      return "Invitation was revoked";
    case "expired":
      return "Invitation expired";
    default:
      return "Invitation is no longer pending";
  }
}
