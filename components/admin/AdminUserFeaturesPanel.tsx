"use client";

import { useCallback, useEffect, useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { FEATURE_AUDIENCE_LABELS, type FeatureAudienceMode } from "@/lib/features/audience";

type UserFeatureRow = {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  audience: FeatureAudienceMode;
  override: boolean | null;
  effective: boolean;
};

interface AdminUserFeaturesPanelProps {
  userId: string;
}

export function AdminUserFeaturesPanel({ userId }: AdminUserFeaturesPanelProps) {
  const [rows, setRows] = useState<UserFeatureRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/users/${userId}/features`);
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load features");
      }
      const data = await response.json();
      setRows(data.features ?? []);
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error ? error.message : "Failed to load user features"
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const setOverride = async (key: string, enabled: boolean | null) => {
    setPendingKey(key);
    try {
      const response = await fetch(`/api/admin/users/${userId}/features`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, enabled }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update");
      }
      toast.success(
        enabled === null
          ? "Override cleared — using audience rules"
          : enabled
            ? "Feature forced on for this user"
            : "Feature forced off for this user"
      );
      await load();
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error ? error.message : "Failed to update feature"
      );
    } finally {
      setPendingKey(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Flag className="h-5 w-5" />
          Feature flags
        </CardTitle>
        <CardDescription>
          Per-user toggles beat global off, audience mode, and allowlists.
          Clear override to fall back to audience rules.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No remote feature flags yet. Create them under Feature Flags.
          </p>
        ) : (
          <div className="space-y-4">
            {rows.map((row) => (
              <div
                key={row.key}
                className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">{row.name}</p>
                    <Badge variant={row.effective ? "default" : "secondary"}>
                      {row.effective ? "On for user" : "Off for user"}
                    </Badge>
                    {!row.enabled ? (
                      <Badge variant="outline">Globally off</Badge>
                    ) : null}
                    {row.override !== null ? (
                      <Badge variant="outline">
                        Override: {row.override ? "on" : "off"}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Audience default</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <code>{row.key}</code>
                    {" · "}
                    {FEATURE_AUDIENCE_LABELS[row.audience] ?? row.audience}
                  </p>
                  <p className="text-sm text-muted-foreground">{row.description}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Switch
                    checked={row.effective}
                    disabled={pendingKey === row.key}
                    onCheckedChange={(checked) => setOverride(row.key, checked)}
                    aria-label={`Toggle ${row.name} for user`}
                  />
                  {row.override !== null ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={pendingKey === row.key}
                      onClick={() => setOverride(row.key, null)}
                    >
                      Clear
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
