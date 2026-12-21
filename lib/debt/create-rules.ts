import { toMoneyAmount } from "@/lib/debt/progress";

export type DebtCreateInput = {
  name?: unknown;
  originalAmount?: unknown;
  cyclePayment?: unknown;
  hasActiveBudget: boolean;
  wantsShare: boolean;
  ownerIsPro: boolean;
  shareEmail?: string;
  ownerEmail?: string;
  invitedUserExists?: boolean;
};

export function validateDebtCreate(input: DebtCreateInput): string | null {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) return "Name is required";

  const originalAmount = toMoneyAmount(input.originalAmount);
  if (originalAmount <= 0) return "Original amount must be greater than 0";

  if (
    input.cyclePayment !== undefined &&
    input.cyclePayment !== null &&
    input.cyclePayment !== ""
  ) {
    const cyclePayment = Number(input.cyclePayment);
    if (!Number.isFinite(cyclePayment) || cyclePayment < 0) {
      return "Monthly payment cannot be negative";
    }
  }

  if (!input.hasActiveBudget) {
    return "An active budget is required to create a debt";
  }

  if (input.wantsShare) {
    if (!input.ownerIsPro) return "Sharing debts requires Pro";
    const email = (input.shareEmail || "").trim().toLowerCase();
    if (!email) return "Email is required";
    if (input.ownerEmail && email === input.ownerEmail.trim().toLowerCase()) {
      return "You cannot share a debt with yourself";
    }
    if (input.invitedUserExists === false) {
      return "That person needs a SinFuga account";
    }
  }

  return null;
}
