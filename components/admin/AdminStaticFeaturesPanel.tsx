"use client";

import { useState } from "react";
import { CheckCircle, Crown, XCircle, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FEATURES, type FeatureKey } from "@/lib/features";
import { featureKeyToRemoteFlagKey } from "@/lib/features/remote-flag-key";
import { AdminStaticFeatureConfigSheet } from "@/components/admin/AdminStaticFeatureConfigSheet";

const PLANS = ["free", "pro"] as const;

/**
 * Admin → Features list. Tap a feature to open a bottom sheet and configure
 * its remote rollout (audience / enable / platforms).
 */
export function AdminStaticFeaturesPanel() {
  const [selectedKey, setSelectedKey] = useState<FeatureKey | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const openFeature = (key: FeatureKey) => {
    setSelectedKey(key);
    setSheetOpen(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Features</h2>
        <p className="text-muted-foreground">
          Tap a feature to configure remote rollout (free / paid / pro audience
          and on/off). Plan badges show hard-coded availability.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Feature Overview</CardTitle>
          <CardDescription>
            All features — tap to open configuration
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {(Object.keys(FEATURES) as FeatureKey[]).map((key) => {
              const feature = FEATURES[key];
              const remoteKey = featureKeyToRemoteFlagKey(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => openFeature(key)}
                  className="w-full text-left border rounded-lg p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold flex items-center gap-2">
                        {feature.label}
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {feature.description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Remote key: <code>{remoteKey}</code>
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      {key}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4">
                    {PLANS.map((plan) => {
                      const hasAccess = (
                        feature.plans as readonly string[]
                      ).includes(plan);
                      return (
                        <div key={plan} className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            {hasAccess ? (
                              <CheckCircle className="h-4 w-4 text-success" />
                            ) : (
                              <XCircle className="h-4 w-4 text-destructive" />
                            )}
                            <span
                              className={`text-sm font-medium ${
                                hasAccess
                                  ? "text-success"
                                  : "text-destructive"
                              }`}
                            >
                              {plan === "pro" ? (
                                <span className="flex items-center gap-1">
                                  <Crown className="h-3 w-3" />
                                  Pro
                                </span>
                              ) : (
                                "Free"
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plan Comparison</CardTitle>
          <CardDescription>What each plan includes</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            {PLANS.map((plan) => (
              <div key={plan} className="border rounded-lg p-4">
                <div className="flex items-center gap-2 mb-4">
                  {plan === "pro" ? (
                    <Crown className="h-5 w-5 text-amber-400" />
                  ) : null}
                  <h3
                    className={`font-semibold text-lg ${
                      plan === "pro" ? "text-amber-400" : "text-foreground"
                    }`}
                  >
                    {plan === "pro" ? "Pro Plan" : "Free Plan"}
                  </h3>
                </div>
                <div className="space-y-2">
                  {(Object.keys(FEATURES) as FeatureKey[])
                    .filter((key) =>
                      (FEATURES[key].plans as readonly string[]).includes(plan)
                    )
                    .map((key) => (
                      <div key={key} className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-success" />
                        <span className="text-sm">{FEATURES[key].label}</span>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <AdminStaticFeatureConfigSheet
        featureKey={selectedKey}
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setSelectedKey(null);
        }}
      />
    </div>
  );
}
