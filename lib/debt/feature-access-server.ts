import type { IUser } from "@/models/User";
import { isRemoteFeatureEnabledForUser } from "@/lib/features/is-remote-feature-enabled";
import { DEBT_REMOTE_FLAG_KEY } from "@/lib/constants/debt-feature";
import { isDebtFeatureTestAccount } from "@/lib/debt/feature-access";

export async function isDebtFeatureEnabledForUser(
  user: IUser,
  platform: "web" | "mobile" = "web"
): Promise<boolean> {
  if (isDebtFeatureTestAccount(user.email)) return true;
  return isRemoteFeatureEnabledForUser(user, DEBT_REMOTE_FLAG_KEY, platform);
}
