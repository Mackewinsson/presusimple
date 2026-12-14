"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Flag,
  Plus,
  Edit,
  Trash2,
  Save,
  Monitor,
  Smartphone,
} from "lucide-react";
import {
  FEATURE_AUDIENCE_LABELS,
  FEATURE_AUDIENCE_MODES,
  type FeatureAudienceMode,
} from "@/lib/features/audience";

export interface AdminRemoteFeature {
  _id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  audience?: FeatureAudienceMode;
  platforms: ("web" | "mobile")[];
  userTypes: ("free" | "pro" | "admin")[];
  rolloutPercentage: number;
  targetUsers?: string[];
  excludeUsers?: string[];
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  lastModifiedBy: string;
}

type FeatureFormState = {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  audience: FeatureAudienceMode;
  platforms: Array<"web" | "mobile">;
  rolloutPercentage: number;
  targetUsers: string;
  excludeUsers: string;
  metadata: string;
};

const EMPTY_FORM: FeatureFormState = {
  key: "",
  name: "",
  description: "",
  enabled: false,
  audience: "all",
  platforms: [],
  rolloutPercentage: 100,
  targetUsers: "",
  excludeUsers: "",
  metadata: "",
};

function parseIdList(value: string): string[] {
  return value
    ? value
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : [];
}

function AudienceRadios(props: {
  name: string;
  value: FeatureAudienceMode;
  onChange: (value: FeatureAudienceMode) => void;
}) {
  return (
    <div>
      <Label>Audience</Label>
      <p className="text-xs text-muted-foreground mt-1 mb-2">
        Who gets this flag when enabled. Per-user overrides still win.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FEATURE_AUDIENCE_MODES.map((mode) => (
          <label key={mode} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={props.name}
              checked={props.value === mode}
              onChange={() => props.onChange(mode)}
            />
            {FEATURE_AUDIENCE_LABELS[mode]}
          </label>
        ))}
      </div>
    </div>
  );
}

function FeatureFormFields(props: {
  idPrefix: string;
  formData: FeatureFormState;
  setFormData: React.Dispatch<React.SetStateAction<FeatureFormState>>;
  audienceRadioName: string;
}) {
  const { idPrefix, formData, setFormData, audienceRadioName } = props;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${idPrefix}-key`}>Feature Key</Label>
          <Input
            id={`${idPrefix}-key`}
            value={formData.key}
            onChange={(e) => setFormData({ ...formData, key: e.target.value })}
            placeholder="e.g., ai-advisor"
          />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-name`}>Feature Name</Label>
          <Input
            id={`${idPrefix}-name`}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., AI Spending Advisor"
          />
        </div>
      </div>

      <div>
        <Label htmlFor={`${idPrefix}-description`}>Description</Label>
        <Textarea
          id={`${idPrefix}-description`}
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="Describe what this feature does..."
        />
      </div>

      <div className="flex items-center space-x-2">
        <Switch
          id={`${idPrefix}-enabled`}
          checked={formData.enabled}
          onCheckedChange={(checked) =>
            setFormData({ ...formData, enabled: checked })
          }
        />
        <Label htmlFor={`${idPrefix}-enabled`}>Enabled</Label>
      </div>

      <AudienceRadios
        name={audienceRadioName}
        value={formData.audience}
        onChange={(audience) => setFormData({ ...formData, audience })}
      />

      <div>
        <Label>Platforms</Label>
        <div className="flex space-x-4 mt-2">
          {(["web", "mobile"] as const).map((platform) => (
            <div key={platform} className="flex items-center space-x-2">
              <input
                type="checkbox"
                id={`${idPrefix}-${platform}`}
                checked={formData.platforms.includes(platform)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setFormData({
                      ...formData,
                      platforms: [...formData.platforms, platform],
                    });
                  } else {
                    setFormData({
                      ...formData,
                      platforms: formData.platforms.filter((p) => p !== platform),
                    });
                  }
                }}
              />
              <Label
                htmlFor={`${idPrefix}-${platform}`}
                className="flex items-center capitalize"
              >
                {platform === "web" ? (
                  <Monitor className="h-4 w-4 mr-1" />
                ) : (
                  <Smartphone className="h-4 w-4 mr-1" />
                )}
                {platform}
              </Label>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Label htmlFor={`${idPrefix}-rollout`}>Rollout Percentage</Label>
        <Input
          id={`${idPrefix}-rollout`}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={formData.rolloutPercentage}
          onChange={(e) =>
            setFormData({
              ...formData,
              rolloutPercentage: parseInt(e.target.value, 10) || 0,
            })
          }
        />
      </div>

      <div>
        <Label htmlFor={`${idPrefix}-targetUsers`}>
          Target User IDs (comma-separated allowlist)
        </Label>
        <Input
          id={`${idPrefix}-targetUsers`}
          value={formData.targetUsers}
          onChange={(e) =>
            setFormData({ ...formData, targetUsers: e.target.value })
          }
          placeholder="user1, user2, user3"
        />
      </div>

      <div>
        <Label htmlFor={`${idPrefix}-excludeUsers`}>
          Exclude User IDs (comma-separated)
        </Label>
        <Input
          id={`${idPrefix}-excludeUsers`}
          value={formData.excludeUsers}
          onChange={(e) =>
            setFormData({ ...formData, excludeUsers: e.target.value })
          }
          placeholder="user1, user2, user3"
        />
      </div>

      <div>
        <Label htmlFor={`${idPrefix}-metadata`}>Metadata (JSON)</Label>
        <Textarea
          id={`${idPrefix}-metadata`}
          value={formData.metadata}
          onChange={(e) =>
            setFormData({ ...formData, metadata: e.target.value })
          }
          placeholder='{"config": "value"}'
        />
      </div>
    </div>
  );
}

export interface AdminFeatureFlagsPanelProps {
  /** Sync list to parent (e.g. overview cards on /admin). */
  onFeaturesChange?: (features: AdminRemoteFeature[]) => void;
  /** Show page-style heading when used on /admin/feature-flags. */
  showHeading?: boolean;
}

export function AdminFeatureFlagsPanel({
  onFeaturesChange,
  showHeading = false,
}: AdminFeatureFlagsPanelProps) {
  const [features, setFeatures] = useState<AdminRemoteFeature[]>([]);
  const [loading, setLoading] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingFeature, setEditingFeature] =
    useState<AdminRemoteFeature | null>(null);
  const [formData, setFormData] = useState<FeatureFormState>(EMPTY_FORM);

  const applyFeatures = useCallback(
    (next: AdminRemoteFeature[]) => {
      setFeatures(next);
      onFeaturesChange?.(next);
    },
    [onFeaturesChange]
  );

  const loadFeatures = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/features");
      if (response.ok) {
        const data = (await response.json()) as AdminRemoteFeature[];
        applyFeatures(data);
      } else {
        toast.error("Failed to load features");
      }
    } catch (error) {
      console.error("Error loading features:", error);
      toast.error("Failed to load features");
    } finally {
      setLoading(false);
    }
  }, [applyFeatures]);

  useEffect(() => {
    void loadFeatures();
  }, [loadFeatures]);

  const buildPayload = () => ({
    ...formData,
    targetUsers: parseIdList(formData.targetUsers),
    excludeUsers: parseIdList(formData.excludeUsers),
    metadata: formData.metadata ? JSON.parse(formData.metadata) : {},
  });

  const handleCreateFeature = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/features", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });

      if (response.ok) {
        toast.success("Feature created successfully");
        setIsCreateDialogOpen(false);
        setFormData(EMPTY_FORM);
        await loadFeatures();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to create feature");
      }
    } catch (error) {
      console.error("Error creating feature:", error);
      toast.error("Failed to create feature");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateFeature = async (feature: AdminRemoteFeature) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/features/${feature.key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });

      if (response.ok) {
        toast.success("Feature updated successfully");
        setEditingFeature(null);
        setFormData(EMPTY_FORM);
        await loadFeatures();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to update feature");
      }
    } catch (error) {
      console.error("Error updating feature:", error);
      toast.error("Failed to update feature");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFeature = async (feature: AdminRemoteFeature) => {
    if (
      !confirm(`Are you sure you want to delete the feature "${feature.name}"?`)
    ) {
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`/api/admin/features/${feature.key}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Feature deleted successfully");
        await loadFeatures();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to delete feature");
      }
    } catch (error) {
      console.error("Error deleting feature:", error);
      toast.error("Failed to delete feature");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFeature = async (feature: AdminRemoteFeature) => {
    try {
      const response = await fetch(`/api/admin/features/${feature.key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !feature.enabled }),
      });

      if (response.ok) {
        toast.success(
          `Feature ${!feature.enabled ? "enabled" : "disabled"} successfully`
        );
        await loadFeatures();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to update feature");
      }
    } catch (error) {
      console.error("Error toggling feature:", error);
      toast.error("Failed to update feature");
    }
  };

  const openEditDialog = (feature: AdminRemoteFeature) => {
    setEditingFeature(feature);
    setFormData({
      key: feature.key,
      name: feature.name,
      description: feature.description,
      enabled: feature.enabled,
      audience: feature.audience || "all",
      platforms: feature.platforms,
      rolloutPercentage: feature.rolloutPercentage,
      targetUsers: feature.targetUsers?.join(", ") || "",
      excludeUsers: feature.excludeUsers?.join(", ") || "",
      metadata: feature.metadata
        ? JSON.stringify(feature.metadata, null, 2)
        : "",
    });
  };

  return (
    <div className="space-y-6">
      {showHeading ? (
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Flag className="h-6 w-6" />
            Feature Flags
          </h2>
          <p className="text-muted-foreground">
            Global on/off, audience (all / free / paid / pro), platforms, and
            allowlists. Per-user overrides are on each user&apos;s admin
            profile.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Feature Flags</h2>
            <p className="text-muted-foreground">
              Audience: all / free / paid / pro. Per-user toggles live on Users.
            </p>
          </div>
        </div>
      )}

      <Dialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setFormData(EMPTY_FORM);
        }}
      >
        <DialogTrigger asChild>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Feature Flag
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[92dvh] overflow-y-auto overscroll-contain sm:max-h-[90vh] sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Feature Flag</DialogTitle>
            <DialogDescription>
              Create a remote flag (e.g. key <code>ai-advisor</code>) with
              audience targeting.
            </DialogDescription>
          </DialogHeader>
          <FeatureFormFields
            idPrefix="create"
            formData={formData}
            setFormData={setFormData}
            audienceRadioName="create-audience"
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateFeature} disabled={loading}>
              <Save className="h-4 w-4 mr-2" />
              Create Feature
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!editingFeature}
        onOpenChange={(open) => {
          if (!open) {
            setEditingFeature(null);
            setFormData(EMPTY_FORM);
          }
        }}
      >
        <DialogContent className="max-h-[92dvh] overflow-y-auto overscroll-contain sm:max-h-[90vh] sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Feature Flag</DialogTitle>
            <DialogDescription>
              Update audience, platforms, rollout, and allowlists.
            </DialogDescription>
          </DialogHeader>
          <FeatureFormFields
            idPrefix="edit"
            formData={formData}
            setFormData={setFormData}
            audienceRadioName="edit-audience"
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingFeature(null);
                setFormData(EMPTY_FORM);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() =>
                editingFeature && handleUpdateFeature(editingFeature)
              }
              disabled={loading}
            >
              <Save className="h-4 w-4 mr-2" />
              Update Feature
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid gap-4">
        {features.map((feature) => (
          <Card key={feature._id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {feature.name}
                    <Badge variant={feature.enabled ? "default" : "secondary"}>
                      {feature.enabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Switch
                    checked={feature.enabled}
                    onCheckedChange={() => handleToggleFeature(feature)}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditDialog(feature)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteFeature(feature)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
                <div>
                  <strong>Key:</strong> <code>{feature.key}</code>
                </div>
                <div>
                  <strong>Platforms:</strong> {feature.platforms.join(", ")}
                </div>
                <div>
                  <strong>Audience:</strong>{" "}
                  {feature.audience
                    ? FEATURE_AUDIENCE_LABELS[feature.audience]
                    : feature.userTypes.join(", ")}
                </div>
                <div>
                  <strong>Rollout:</strong> {feature.rolloutPercentage}%
                </div>
              </div>
              {feature.targetUsers && feature.targetUsers.length > 0 && (
                <div className="mt-2 text-sm">
                  <strong>Allowlist:</strong> {feature.targetUsers.length} users
                </div>
              )}
              {feature.excludeUsers && feature.excludeUsers.length > 0 && (
                <div className="mt-2 text-sm">
                  <strong>Excluded:</strong> {feature.excludeUsers.length} users
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {features.length === 0 && !loading && (
        <Card>
          <CardContent className="text-center py-8">
            <Flag className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No feature flags yet</h3>
            <p className="text-muted-foreground mb-4">
              Create <code>ai-advisor</code> (and other remote flags) here to
              control rollout by audience.
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Feature Flag
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
