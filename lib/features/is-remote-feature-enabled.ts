import Feature from "@/models/Feature";
import type { IUser } from "@/models/User";
import { evaluateRemoteFeatureForUser } from "@/lib/features/audience";

/**
 * Server-side check for a remote Feature document (admin feature flags).
 */
export async function isRemoteFeatureEnabledForUser(
  user: IUser,
  featureKey: string,
  platform: "web" | "mobile" = "web"
): Promise<boolean> {
  const feature = await Feature.findOne({
    key: featureKey.toLowerCase(),
    platforms: platform,
  });

  if (!feature) {
    return false;
  }

  return evaluateRemoteFeatureForUser({ user, feature });
}
