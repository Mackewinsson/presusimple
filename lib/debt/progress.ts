import { type DebtDirection } from "@/lib/constants/debt";

/** Whole currency units, same as savings. Allows signed deltas. */
export function toWholeUnits(value: unknown): number {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 0;
  return Math.trunc(amount);
}

/** Debt amounts use whole currency units, same as savings. */
export function toMoneyAmount(value: unknown): number {
  return Math.max(0, toWholeUnits(value));
}

export function getDebtPaidAmount(params: {
  originalAmount: number;
  remainingAmount: number;
}): number {
  const original = Math.max(0, toMoneyAmount(params.originalAmount));
  const remaining = Math.max(0, toMoneyAmount(params.remainingAmount));
  return Math.max(0, toMoneyAmount(original - remaining));
}

export function getDebtProgressPercent(params: {
  originalAmount: number;
  remainingAmount: number;
}): number {
  const original = Math.max(0, toMoneyAmount(params.originalAmount));
  if (original <= 0) {
    return toMoneyAmount(params.remainingAmount) <= 0 ? 100 : 0;
  }
  const paid = getDebtPaidAmount(params);
  return Math.min(100, Math.max(0, (paid / original) * 100));
}

export function isDebtPaidOff(params: {
  originalAmount: number;
  remainingAmount: number;
}): boolean {
  return (
    toMoneyAmount(params.originalAmount) > 0 &&
    toMoneyAmount(params.remainingAmount) <= 0
  );
}

export function applyDebtDelta(params: {
  originalAmount: number;
  remainingAmount: number;
  delta: number;
}): { originalAmount: number; remainingAmount: number } {
  const delta = toWholeUnits(params.delta);
  const original = Math.max(0, toMoneyAmount(params.originalAmount));
  const currentRemaining = Math.max(0, toMoneyAmount(params.remainingAmount));
  let remaining = currentRemaining + delta;
  if (remaining < 0) remaining = 0;
  // Cap total payments at the original debt value: remaining never exceeds original.
  if (remaining > original) remaining = original;
  return {
    originalAmount: original,
    remainingAmount: toMoneyAmount(remaining),
  };
}

export function getMaxDebtPayment(remainingAmount: number): number {
  return Math.max(0, toMoneyAmount(remainingAmount));
}

export function getMaxDebtIncrease(params: {
  originalAmount: number;
  remainingAmount: number;
}): number {
  return Math.max(
    0,
    toMoneyAmount(params.originalAmount) - toMoneyAmount(params.remainingAmount)
  );
}

export function invertDebtDirection(direction: DebtDirection): DebtDirection {
  return direction;
}

/** MVP: owner always owes; accepted collaborator is the person receiving payments. */
export function viewerOwesDebt(params: {
  isOwner: boolean;
  direction?: DebtDirection;
}): boolean {
  return params.isOwner;
}

export function viewerIsDebtor(params: {
  viewerRole: string;
  direction?: DebtDirection;
}): boolean {
  return params.viewerRole === "owner";
}

export function viewerIsCreditor(params: {
  viewerRole: string;
  direction?: DebtDirection;
}): boolean {
  return params.viewerRole === "collaborator";
}

export function sumViewerDebtRemaining(
  debts: Array<{
    remainingAmount: number;
    direction: DebtDirection;
    viewerRole: string;
    collaboratorStatus?: string | null;
  }>
): number {
  return toMoneyAmount(
    debts.reduce((sum, debt) => {
      const isOwner = debt.viewerRole === "owner";
      const acceptedCollaborator =
        debt.viewerRole === "collaborator" &&
        debt.collaboratorStatus === "accepted";
      if (!isOwner && !acceptedCollaborator) return sum;
      if (
        !viewerOwesDebt({
          isOwner,
          direction: debt.direction,
        })
      ) {
        return sum;
      }
      return sum + Math.max(0, toMoneyAmount(debt.remainingAmount));
    }, 0)
  );
}
