import type { IUser } from "@/models/User";
import { getEffectiveUserTier } from "@/lib/userAccess";

/** Feature-tab audience modes (remote Feature flags). */
export const FEATURE_AUDIENCE_MODES = [
  "all",
  "free",
  "paid",
  "pro",
] as const;

export type FeatureAudienceMode = (typeof FEATURE_AUDIENCE_MODES)[number];

export const FEATURE_AUDIENCE_LABELS: Record<FeatureAudienceMode, string> = {
  all: "All users",
  free: "Free users only",
  paid: "Paid users only (no trial)",
  pro: "Pro accounts (paid, trial, permanent grants)",
};

export function isFeatureAudienceMode(
  value: unknown
): value is FeatureAudienceMode {
  return (
    value === "all" ||
    value === "free" ||
    value === "paid" ||
    value === "pro"
  );
}

/**
 * Map audience → legacy userTypes (kept for older docs / validators).
 * paid and pro both map to `pro` in legacy types; paid is refined via isPaid at eval.
 */
export function userTypesFromAudience(
  audience: FeatureAudienceMode
): Array<"free" | "pro" | "admin"> {
  switch (audience) {
    case "free":
      return ["free"];
    case "paid":
    case "pro":
      return ["pro"];
    case "all":
    default:
      return ["free", "pro", "admin"];
  }
}

/** Infer audience from legacy userTypes when `audience` is unset. */
export function audienceFromUserTypes(
  userTypes: string[] | undefined | null
): FeatureAudienceMode {
  const set = new Set((userTypes ?? []).map((t) => t.toLowerCase()));
  const hasFree = set.has("free");
  const hasPro = set.has("pro");
  if (hasFree && hasPro) return "all";
  if (hasPro && !hasFree) return "pro";
  if (hasFree && !hasPro) return "free";
  return "all";
}

export function resolveFeatureAudience(feature: {
  audience?: string | null;
  userTypes?: string[] | null;
}): FeatureAudienceMode {
  if (isFeatureAudienceMode(feature.audience)) {
    return feature.audience;
  }
  return audienceFromUserTypes(feature.userTypes);
}

/**
 * Locked rule: paid = isPaid only (excludes trial).
 * Locked rule: pro = effective Pro (paid + trial + permanent grants).
 */
export function matchesFeatureAudience(
  user: Pick<IUser, "isPaid" | "plan" | "trialEnd" | "subscriptionType">,
  audience: FeatureAudienceMode
): boolean {
  const tier = getEffectiveUserTier(user as IUser);
  switch (audience) {
    case "all":
      return true;
    case "free":
      return tier === "free";
    case "paid":
      return user.isPaid === true;
    case "pro":
      return tier === "pro";
    default:
      return false;
  }
}

export function getUserFeatureOverride(
  user: {
    featureOverrides?: Record<string, boolean> | Map<string, boolean> | null;
  },
  featureKey: string
): boolean | undefined {
  const key = featureKey.toLowerCase();
  const overrides = user.featureOverrides;
  if (!overrides) return undefined;
  if (overrides instanceof Map) {
    if (overrides.has(key)) return overrides.get(key);
    return undefined;
  }
  if (Object.prototype.hasOwnProperty.call(overrides, key)) {
    return overrides[key];
  }
  return undefined;
}

export function featureOverridesToObject(
  overrides?: Record<string, boolean> | Map<string, boolean> | null
): Record<string, boolean> {
  if (!overrides) return {};
  if (overrides instanceof Map) {
    return Object.fromEntries(overrides.entries());
  }
  return { ...overrides };
}

/**
 * Locked evaluation order:
 * 1. Per-user override true → ON (beats global off, audience, and allowlist)
 * 2. Per-user override false → OFF
 * 3. Global enabled === false → OFF
 * 4. Audience mode (all / free / paid / pro)
 * 5. excludeUsers
 * 6. targetUsers allowlist (only when no override; override already won above)
 * 7. Rollout percentage
 *
 * Clearing an override (undefined) falls back to audience + allowlist + rollout.
 */
export function evaluateRemoteFeatureForUser(params: {
  user: IUser & {
    featureOverrides?: Record<string, boolean> | Map<string, boolean>;
  };
  feature: {
    key: string;
    enabled: boolean;
    audience?: string | null;
    userTypes?: string[] | null;
    targetUsers?: string[] | null;
    excludeUsers?: string[] | null;
    rolloutPercentage?: number | null;
  };
  hashFn?: (input: string) => number;
}): boolean {
  const { user, feature, hashFn = defaultHash } = params;

  const override = getUserFeatureOverride(user, feature.key);
  if (override === true) return true;
  if (override === false) return false;

  if (!feature.enabled) {
    return false;
  }

  const audience = resolveFeatureAudience(feature);
  if (!matchesFeatureAudience(user, audience)) {
    return false;
  }

  const userId = String(user._id);
  if (feature.excludeUsers?.includes(userId)) {
    return false;
  }

  if (feature.targetUsers && feature.targetUsers.length > 0) {
    return feature.targetUsers.includes(userId);
  }

  const rollout =
    typeof feature.rolloutPercentage === "number"
      ? feature.rolloutPercentage
      : 100;
  if (rollout < 100) {
    return hashFn(userId + feature.key) % 100 < rollout;
  }

  return true;
}

function defaultHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}
