import Feature from "@/models/Feature";
import { getEffectiveUserTier } from "@/lib/userAccess";
import type { IUser } from "@/models/User";

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

/**
 * Server-side check for a remote Feature document (admin feature flags).
 * Mirrors filtering in `/api/features` for a single key.
 */
export async function isRemoteFeatureEnabledForUser(
  user: IUser,
  featureKey: string,
  platform: "web" | "mobile" = "web"
): Promise<boolean> {
  const userType = getEffectiveUserTier(user);
  const feature = await Feature.findOne({
    key: featureKey.toLowerCase(),
    enabled: true,
    platforms: platform,
    userTypes: userType,
  });

  if (!feature) {
    return false;
  }

  const userId = String(user._id);

  if (feature.excludeUsers?.includes(userId)) {
    return false;
  }

  if (feature.targetUsers && feature.targetUsers.length > 0) {
    return feature.targetUsers.includes(userId);
  }

  if (feature.rolloutPercentage < 100) {
    const hash = hashString(userId + feature.key);
    return hash % 100 < feature.rolloutPercentage;
  }

  return true;
}
