import { FEATURES, FeatureKey } from "./features";
import { IUser } from "@/models/User";
import { isInTrial } from "@/lib/utils";
import { hasPermanentProGrant } from "@/lib/billing/grace-period";

export type UserTier = "free" | "pro";

/**
 * Single source of truth for whether a user should receive Pro-tier access.
 * Combines paid status, active trial, and plan — expired trials downgrade to free
 * even when plan is still "pro" in the database.
 */
export function getEffectiveUserTier(
  user: IUser | null | undefined
): UserTier {
  if (!user) return "free";

  if (user.isPaid) return "pro";

  const isPaid = user.isPaid ?? false;
  if (isInTrial(user.trialEnd ?? null, isPaid)) return "pro";

  // Admin/manual Pro without trial dates (explicit grants only)
  if (user.plan === "pro" && !user.trialEnd && hasPermanentProGrant(user)) {
    return "pro";
  }

  return "free";
}

export function hasEffectiveProAccess(
  user: IUser | null | undefined
): boolean {
  return getEffectiveUserTier(user) === "pro";
}

/**
 * Returns true only for users with a paid Pro subscription (or permanent admin Pro grant),
 * excluding unpaid trial and billing-grace users.
 */
export function hasPaidProAccess(
  user: IUser | null | undefined
): boolean {
  if (!user) return false;
  if (user.isPaid) return true;
  return user.plan === "pro" && !user.trialEnd && hasPermanentProGrant(user);
}

export function hasAccess(user: IUser | null | undefined, featureKey: FeatureKey): boolean {
  if (!user) return false;

  const feature = FEATURES[featureKey];
  if ("paidOnly" in feature && feature.paidOnly) {
    return hasPaidProAccess(user);
  }

  const userPlan = getEffectiveUserTier(user);

  return (feature.plans as readonly string[]).includes(userPlan);
}

export function getUserPlan(user: IUser | null | undefined): UserTier {
  return getEffectiveUserTier(user);
}

export function getAvailableFeatures(user: IUser | null | undefined): FeatureKey[] {
  if (!user) return [];

  return (Object.keys(FEATURES) as FeatureKey[]).filter((key) =>
    hasAccess(user, key)
  );
}

export function getProFeatures(): FeatureKey[] {
  return Object.entries(FEATURES)
    .filter(([_, feature]) => feature.plans.includes("pro" as any) && !feature.plans.includes("free" as any))
    .map(([key, _]) => key as FeatureKey);
} 