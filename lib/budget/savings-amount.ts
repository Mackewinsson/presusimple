/**
 * Savings amounts are always whole currency units in the budget's own currency
 * (no FX conversion, no fractional cents).
 */
export function savingsAmountFromPercent(
  envelopeTotal: number,
  percent: number
): number {
  const envelope = Math.max(0, envelopeTotal);
  const pct = Math.max(0, Math.min(100, percent));
  return Math.floor((envelope * pct) / 100);
}

/**
 * Clamp a whole-unit savings target against spent floor and remaining envelope
 * after other categories.
 */
export function clampSavingsAmount(params: {
  target: number;
  spent: number;
  envelopeTotal: number;
  otherCategoriesBudgeted: number;
}): number {
  const envelope = Math.max(0, params.envelopeTotal);
  const other = Math.max(0, params.otherCategoriesBudgeted);
  const maxByEnvelope = Math.max(0, Math.floor(envelope - other));
  const minBySpent = Math.max(0, Math.ceil(params.spent));
  let amount = Math.floor(params.target);
  amount = Math.max(amount, minBySpent);
  amount = Math.min(amount, maxByEnvelope);
  // If spent alone exceeds room, keep spent floor even if it squeezes available
  if (minBySpent > maxByEnvelope) {
    return minBySpent;
  }
  return amount;
}
