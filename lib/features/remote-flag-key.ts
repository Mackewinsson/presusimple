import type { FeatureKey } from "@/lib/features";
import { AI_ADVISOR_REMOTE_FLAG_KEY } from "@/lib/constants/ai-advisor";

/**
 * Map static plan FeatureKey (camelCase) → remote Feature document key (kebab-case).
 * Explicit overrides for known product flags.
 */
const REMOTE_FLAG_KEY_OVERRIDES: Partial<Record<FeatureKey, string>> = {
  aiAdvisor: AI_ADVISOR_REMOTE_FLAG_KEY,
};

/** aiBudgeting → ai-budgeting */
export function featureKeyToRemoteFlagKey(featureKey: string): string {
  const override = REMOTE_FLAG_KEY_OVERRIDES[featureKey as FeatureKey];
  if (override) return override;
  return featureKey
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/_/g, "-")
    .toLowerCase();
}
