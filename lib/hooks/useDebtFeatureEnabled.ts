"use client";

import { useSession } from "next-auth/react";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { DEBT_REMOTE_FLAG_KEY } from "@/lib/constants/debt-feature";
import { isDebtFeatureTestAccount } from "@/lib/debt/feature-access";

export function useDebtFeatureEnabled(): boolean {
  const { data: session } = useSession();
  const remoteFlags = useRemoteFeatureFlags();
  if (isDebtFeatureTestAccount(session?.user?.email)) return true;
  return remoteFlags.isFeatureEnabled(DEBT_REMOTE_FLAG_KEY);
}
