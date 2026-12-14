"use client";

import { useCallback, useEffect, useState } from "react";
import { Crown, CheckCircle, XCircle, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetFooter,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { FEATURES, type FeatureKey } from "@/lib/features";
import {
  FEATURE_AUDIENCE_LABELS,
  FEATURE_AUDIENCE_MODES,
  type FeatureAudienceMode,
} from "@/lib/features/audience";
import { featureKeyToRemoteFlagKey } from "@/lib/features/remote-flag-key";
import type { AdminRemoteFeature } from "@/components/admin/AdminFeatureFlagsPanel";

export interface AdminStaticFeatureConfigSheetProps {
  featureKey: FeatureKey | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

export function AdminStaticFeatureConfigSheet({
  featureKey,
  open,
  onOpenChange,
  onSaved,
}: AdminStaticFeatureConfigSheetProps) {
  const feature = featureKey ? FEATURES[featureKey] : null;
  const remoteKey = featureKey ? featureKeyToRemoteFlagKey(featureKey) : "";

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remote, setRemote] = useState<AdminRemoteFeature | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [audience, setAudience] = useState<FeatureAudienceMode>("pro");
  const [platforms, setPlatforms] = useState<Array<"web" | "mobile">>([
    "web",
    "mobile",
  ]);

  const loadRemote = useCallback(async () => {
    if (!featureKey || !remoteKey) return;
    try {
      setLoading(true);
      const response = await fetch("/api/admin/features");
      if (!response.ok) {
        toast.error("Failed to load remote flags");
        return;
      }
      const list = (await response.json()) as AdminRemoteFeature[];
      const match =
        list.find((f) => f.key.toLowerCase() === remoteKey.toLowerCase()) ??
        null;
      setRemote(match);
      if (match) {
        setEnabled(match.enabled);
        setAudience(match.audience || "pro");
        setPlatforms(
          match.platforms?.length ? [...match.platforms] : ["web", "mobile"]
        );
      } else {
        setEnabled(false);
        setAudience("pro");
        setPlatforms(["web", "mobile"]);
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to load remote flags");
    } finally {
      setLoading(false);
    }
  }, [featureKey, remoteKey]);

  useEffect(() => {
    if (open && featureKey) {
      void loadRemote();
    }
  }, [open, featureKey, loadRemote]);

  const togglePlatform = (platform: "web" | "mobile") => {
    setPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((p) => p !== platform)
        : [...prev, platform]
    );
  };

  const handleCreate = async () => {
    if (!feature || !featureKey) return;
    if (platforms.length === 0) {
      toast.error("Select at least one platform");
      return;
    }
    try {
      setSaving(true);
      const response = await fetch("/api/admin/features", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: remoteKey,
          name: feature.label,
          description: feature.description,
          enabled,
          audience,
          platforms,
          rolloutPercentage: 100,
        }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || "Failed to create remote flag");
        return;
      }
      toast.success(`Created remote flag ${remoteKey}`);
      await loadRemote();
      onSaved?.();
    } catch (error) {
      console.error(error);
      toast.error("Failed to create remote flag");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!remote) return;
    if (platforms.length === 0) {
      toast.error("Select at least one platform");
      return;
    }
    try {
      setSaving(true);
      const response = await fetch(`/api/admin/features/${remote.key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          audience,
          platforms,
        }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || "Failed to update flag");
        return;
      }
      toast.success("Feature rollout updated");
      await loadRemote();
      onSaved?.();
    } catch (error) {
      console.error(error);
      toast.error("Failed to update flag");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      contentClassName="flex max-h-[92dvh] flex-col gap-0 overflow-hidden sm:max-w-md"
    >
      <AppBottomSheetHeader className="shrink-0 space-y-1.5 border-b border-border/60 pb-3 text-left">
        <AppBottomSheetTitle>
          {feature?.label ?? "Feature"}
        </AppBottomSheetTitle>
        <AppBottomSheetDescription>
          Configure remote rollout for this feature. Plan availability below is
          hard-coded; audience controls who gets the remote flag when enabled.
        </AppBottomSheetDescription>
      </AppBottomSheetHeader>

      {/* Inner scroller — keep overflow off the Vaul shell; no-drag so touch scrolls */}
      <div
        data-vaul-no-drag=""
        className="min-h-0 flex-1 touch-pan-y space-y-5 overflow-y-auto overscroll-contain px-4 py-4"
      >
        {feature && featureKey ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{featureKey}</Badge>
              <Badge variant="secondary">
                remote: <code className="ml-1">{remoteKey}</code>
              </Badge>
            </div>

            <p className="text-sm text-muted-foreground">
              {feature.description}
            </p>

            <div>
              <Label className="text-xs text-muted-foreground">
                Plan availability (static)
              </Label>
              <div className="mt-2 flex items-center gap-4">
                {(["free", "pro"] as const).map((plan) => {
                  const hasAccess = (
                    feature.plans as readonly string[]
                  ).includes(plan);
                  return (
                    <div
                      key={plan}
                      className="flex items-center gap-1.5 text-sm"
                    >
                      {hasAccess ? (
                        <CheckCircle className="h-4 w-4 text-success" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive" />
                      )}
                      {plan === "pro" ? (
                        <span className="flex items-center gap-1">
                          <Crown className="h-3 w-3" />
                          Pro
                        </span>
                      ) : (
                        "Free"
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading remote flag…
              </div>
            ) : (
              <div className="space-y-4 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="feature-remote-enabled">
                      Remote flag on
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Global switch for <code>{remoteKey}</code>
                    </p>
                  </div>
                  <Switch
                    id="feature-remote-enabled"
                    checked={enabled}
                    onCheckedChange={setEnabled}
                  />
                </div>

                <div>
                  <Label>Audience</Label>
                  <p className="mb-2 text-xs text-muted-foreground">
                    paid = paying only; pro = paid + trial + grants. Per-user
                    overrides are on Users.
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {FEATURE_AUDIENCE_MODES.map((mode) => (
                      <label
                        key={mode}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="radio"
                          name="static-feature-audience"
                          checked={audience === mode}
                          onChange={() => setAudience(mode)}
                        />
                        {FEATURE_AUDIENCE_LABELS[mode]}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <Label>Platforms</Label>
                  <div className="mt-2 flex gap-4">
                    {(["web", "mobile"] as const).map((platform) => (
                      <label
                        key={platform}
                        className="flex items-center gap-2 text-sm capitalize"
                      >
                        <input
                          type="checkbox"
                          checked={platforms.includes(platform)}
                          onChange={() => togglePlatform(platform)}
                        />
                        {platform}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Force a single user on/off from Admin → Users → open that user →
              feature overrides.
            </p>
          </>
        ) : null}
      </div>

      <AppBottomSheetFooter className="shrink-0 gap-2 border-t border-border/60 pt-3">
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
        {!loading && !remote && (
          <Button onClick={handleCreate} disabled={saving || !feature}>
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Create remote flag
          </Button>
        )}
        {!loading && remote && (
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save
          </Button>
        )}
      </AppBottomSheetFooter>
    </AppBottomSheet>
  );
}
