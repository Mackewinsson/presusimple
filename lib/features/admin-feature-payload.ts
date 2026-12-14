import {
  isFeatureAudienceMode,
  userTypesFromAudience,
  type FeatureAudienceMode,
} from "@/lib/features/audience";

export type NormalizedFeatureWrite = {
  key?: string;
  name?: string;
  description?: string;
  enabled?: boolean;
  audience?: FeatureAudienceMode;
  platforms?: Array<"web" | "mobile">;
  userTypes?: Array<"free" | "pro" | "admin">;
  rolloutPercentage?: number;
  targetUsers?: string[];
  excludeUsers?: string[];
  metadata?: Record<string, unknown>;
};

/**
 * Normalize create/update payloads: sync audience ↔ userTypes, parse lists.
 */
export function normalizeFeatureWritePayload(
  raw: Record<string, unknown>,
  options: { partial?: boolean } = {}
): { data: NormalizedFeatureWrite; error?: string } {
  const data: NormalizedFeatureWrite = {};
  const partial = options.partial === true;

  if (typeof raw.key === "string") {
    data.key = raw.key.trim().toLowerCase();
  }
  if (typeof raw.name === "string") data.name = raw.name.trim();
  if (typeof raw.description === "string") data.description = raw.description.trim();
  if (typeof raw.enabled === "boolean") data.enabled = raw.enabled;

  if (raw.platforms !== undefined) {
    if (!Array.isArray(raw.platforms)) {
      return { data, error: "platforms must be an array" };
    }
    const platforms = raw.platforms.filter(
      (p): p is "web" | "mobile" => p === "web" || p === "mobile"
    );
    if (platforms.length === 0 && !partial) {
      return { data, error: "At least one platform is required" };
    }
    data.platforms = platforms;
  }

  if (raw.audience !== undefined) {
    if (!isFeatureAudienceMode(raw.audience)) {
      return {
        data,
        error: "audience must be one of: all, free, paid, pro",
      };
    }
    data.audience = raw.audience;
    data.userTypes = userTypesFromAudience(raw.audience);
  } else if (raw.userTypes !== undefined) {
    if (!Array.isArray(raw.userTypes)) {
      return { data, error: "userTypes must be an array" };
    }
    const userTypes = raw.userTypes.filter(
      (t): t is "free" | "pro" | "admin" =>
        t === "free" || t === "pro" || t === "admin"
    );
    data.userTypes = userTypes;
  }

  if (raw.rolloutPercentage !== undefined) {
    const n = Number(raw.rolloutPercentage);
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      return { data, error: "rolloutPercentage must be 0-100" };
    }
    data.rolloutPercentage = n;
  }

  if (raw.targetUsers !== undefined) {
    data.targetUsers = normalizeIdList(raw.targetUsers);
  }
  if (raw.excludeUsers !== undefined) {
    data.excludeUsers = normalizeIdList(raw.excludeUsers);
  }

  if (raw.metadata !== undefined) {
    if (raw.metadata && typeof raw.metadata === "object" && !Array.isArray(raw.metadata)) {
      data.metadata = raw.metadata as Record<string, unknown>;
    } else if (raw.metadata === null) {
      data.metadata = {};
    } else {
      return { data, error: "metadata must be an object" };
    }
  }

  return { data };
}

function normalizeIdList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}
