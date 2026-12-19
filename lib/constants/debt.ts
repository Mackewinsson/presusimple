export const DEBT_KIND_PERSONAL = "personal" as const;
export const DEBT_KIND_SHARED = "shared" as const;
export const DEBT_KINDS = [DEBT_KIND_PERSONAL, DEBT_KIND_SHARED] as const;
export type DebtKind = (typeof DEBT_KINDS)[number];

export const DEBT_TYPE_CREDIT_CARD = "credit_card" as const;
export const DEBT_TYPE_LOAN = "loan" as const;
export const DEBT_TYPE_OTHER = "other" as const;
export const DEBT_TYPES = [
  DEBT_TYPE_CREDIT_CARD,
  DEBT_TYPE_LOAN,
  DEBT_TYPE_OTHER,
] as const;
export type DebtType = (typeof DEBT_TYPES)[number];

export const DEBT_DIRECTION_I_OWE = "i_owe" as const;
/** MVP: the person who creates the debt is the one who owes it. */
export const DEBT_DIRECTIONS = [DEBT_DIRECTION_I_OWE] as const;
export type DebtDirection = (typeof DEBT_DIRECTIONS)[number];

export const DEBT_COLLAB_PENDING = "pending" as const;
export const DEBT_COLLAB_ACCEPTED = "accepted" as const;
export const DEBT_COLLAB_REVOKED = "revoked" as const;
export const DEBT_COLLAB_EXPIRED = "expired" as const;

/** Pending debt-share invitations expire after this many days. */
export const DEBT_INVITE_TTL_DAYS = 7;

export const DEBT_VIEWER_OWNER = "owner" as const;
export const DEBT_VIEWER_COLLABORATOR = "collaborator" as const;
export const DEBT_VIEWER_INVITEE = "invitee" as const;

export function isDebtKind(value: unknown): value is DebtKind {
  return value === DEBT_KIND_PERSONAL || value === DEBT_KIND_SHARED;
}

export function isDebtType(value: unknown): value is DebtType {
  return (
    value === DEBT_TYPE_CREDIT_CARD ||
    value === DEBT_TYPE_LOAN ||
    value === DEBT_TYPE_OTHER
  );
}

export function isDebtDirection(value: unknown): value is DebtDirection {
  return value === DEBT_DIRECTION_I_OWE;
}
