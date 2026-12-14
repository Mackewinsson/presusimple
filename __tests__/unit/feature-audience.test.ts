import {
  evaluateRemoteFeatureForUser,
  matchesFeatureAudience,
} from "@/lib/features/audience";

const baseFeature = {
  key: "ai-advisor",
  enabled: true,
  audience: "pro" as const,
  targetUsers: [] as string[],
  excludeUsers: [] as string[],
  rolloutPercentage: 100,
};

function user(partial: Record<string, unknown>) {
  return {
    _id: "user-1",
    email: "u@example.com",
    plan: "free",
    isPaid: false,
    trialEnd: null,
    subscriptionType: null,
    ...partial,
  } as any;
}

describe("feature audience + locked override rules", () => {
  it("paid audience requires isPaid (excludes trial-only Pro)", () => {
    const trialPro = user({
      plan: "pro",
      isPaid: false,
      trialEnd: new Date(Date.now() + 86400000),
      subscriptionType: "trial_signup",
    });
    expect(matchesFeatureAudience(trialPro, "paid")).toBe(false);
    expect(matchesFeatureAudience(trialPro, "pro")).toBe(true);
    expect(matchesFeatureAudience(user({ isPaid: true, plan: "pro" }), "paid")).toBe(
      true
    );
  });

  it("per-user override on beats global off", () => {
    const result = evaluateRemoteFeatureForUser({
      user: user({ featureOverrides: { "ai-advisor": true } }),
      feature: { ...baseFeature, enabled: false },
    });
    expect(result).toBe(true);
  });

  it("per-user override off beats audience", () => {
    const result = evaluateRemoteFeatureForUser({
      user: user({
        isPaid: true,
        plan: "pro",
        featureOverrides: { "ai-advisor": false },
      }),
      feature: { ...baseFeature, audience: "all" },
    });
    expect(result).toBe(false);
  });

  it("clearing override falls back to audience", () => {
    const paidUser = user({ isPaid: true, plan: "pro" });
    expect(
      evaluateRemoteFeatureForUser({
        user: paidUser,
        feature: { ...baseFeature, audience: "paid" },
      })
    ).toBe(true);
    expect(
      evaluateRemoteFeatureForUser({
        user: user({ isPaid: false, plan: "free" }),
        feature: { ...baseFeature, audience: "paid" },
      })
    ).toBe(false);
  });

  it("user override wins over allowlist", () => {
    const result = evaluateRemoteFeatureForUser({
      user: user({
        _id: "not-on-list",
        featureOverrides: { "ai-advisor": true },
      }),
      feature: {
        ...baseFeature,
        enabled: true,
        audience: "all",
        targetUsers: ["someone-else"],
      },
    });
    expect(result).toBe(true);
  });

  it("without override, allowlist still applies", () => {
    expect(
      evaluateRemoteFeatureForUser({
        user: user({ _id: "not-on-list" }),
        feature: {
          ...baseFeature,
          audience: "all",
          targetUsers: ["someone-else"],
        },
      })
    ).toBe(false);
    expect(
      evaluateRemoteFeatureForUser({
        user: user({ _id: "someone-else" }),
        feature: {
          ...baseFeature,
          audience: "all",
          targetUsers: ["someone-else"],
        },
      })
    ).toBe(true);
  });
});
