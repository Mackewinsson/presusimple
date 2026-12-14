import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireAuth } from "@/lib/auth-middleware";
import User, { IUser } from "@/models/User";
import { hasAccess } from "@/lib/userAccess";
import { isRemoteFeatureEnabledForUser } from "@/lib/features/is-remote-feature-enabled";
import { resolveRequestFeaturePlatform } from "@/lib/features/resolve-request-platform";
import {
  AI_ADVISOR_BURST_LIMIT_PER_MINUTE,
  AI_ADVISOR_REMOTE_FLAG_KEY,
} from "@/lib/constants/ai-advisor";

const burstLimitMap = new Map<string, { count: number; resetTime: number }>();

export function checkAdvisorBurstLimit(userId: string): boolean {
  const now = Date.now();
  const userLimit = burstLimitMap.get(userId);

  if (!userLimit || now > userLimit.resetTime) {
    burstLimitMap.set(userId, { count: 1, resetTime: now + 60_000 });
    return true;
  }

  if (userLimit.count >= AI_ADVISOR_BURST_LIMIT_PER_MINUTE) {
    return false;
  }

  userLimit.count += 1;
  return true;
}

/** Test helper to clear in-memory rate limit state. */
export function clearAdvisorBurstLimitForTests(): void {
  burstLimitMap.clear();
}

export type AdvisorAuthSuccess = {
  user: IUser;
  userId: string;
};

export type AdvisorAuthFailure = {
  error: NextResponse | Response;
};

export async function requireAdvisorUser(
  request: NextRequest
): Promise<AdvisorAuthSuccess | AdvisorAuthFailure> {
  let userEmail: string | null = null;

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const authResult = requireAuth(request);
    if ("error" in authResult) {
      return { error: authResult.error };
    }
    userEmail = authResult.user.email;
  } else {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return {
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }
    userEmail = session.user.email;
  }

  const user = await User.findOne({ email: userEmail });
  if (!user) {
    return {
      error: NextResponse.json({ error: "User not found" }, { status: 404 }),
    };
  }

  if (!hasAccess(user, "aiAdvisor")) {
    return {
      error: NextResponse.json(
        { error: "Pro subscription required for AI Spending Advisor" },
        { status: 403 }
      ),
    };
  }

  // Platform mismatch → feature stays off (web-only on mobile, and reverse)
  const platform = resolveRequestFeaturePlatform(request);
  const flagEnabled = await isRemoteFeatureEnabledForUser(
    user,
    AI_ADVISOR_REMOTE_FLAG_KEY,
    platform
  );
  if (!flagEnabled) {
    return {
      error: NextResponse.json(
        { error: "AI Spending Advisor is not available" },
        { status: 403 }
      ),
    };
  }

  const userId = user._id.toString();
  if (!checkAdvisorBurstLimit(userId)) {
    return {
      error: NextResponse.json(
        { error: "Too many requests. Please wait a minute before trying again." },
        { status: 429 }
      ),
    };
  }

  return { user, userId };
}
