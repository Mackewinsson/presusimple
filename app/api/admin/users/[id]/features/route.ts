import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import User from "@/models/User";
import Feature from "@/models/Feature";
import { requireAdminApi } from "@/lib/auth/admin";
import {
  evaluateRemoteFeatureForUser,
  featureOverridesToObject,
  getUserFeatureOverride,
  resolveFeatureAudience,
} from "@/lib/features/audience";

/**
 * GET /api/admin/users/[id]/features
 * Lists remote features with this user's override + effective on/off.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await params;
    await dbConnect();
    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const features = await Feature.find({}).sort({ key: 1 });
    const overrides = featureOverridesToObject(
      user.featureOverrides as Record<string, boolean> | Map<string, boolean>
    );

    return NextResponse.json({
      userId: String(user._id),
      email: user.email,
      featureOverrides: overrides,
      features: features.map((feature) => {
        const override = getUserFeatureOverride(user, feature.key);
        return {
          key: feature.key,
          name: feature.name,
          description: feature.description,
          enabled: feature.enabled,
          audience: resolveFeatureAudience(feature),
          override: override === undefined ? null : override,
          effective: evaluateRemoteFeatureForUser({ user, feature }),
        };
      }),
    });
  } catch (error) {
    console.error("Error listing user features:", error);
    return NextResponse.json(
      { error: "Failed to list user features" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/users/[id]/features
 * Body: { key: string, enabled: boolean | null }
 * - boolean → set per-user override (beats global off / audience / allowlist)
 * - null → clear override (fall back to audience)
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const key =
      typeof body.key === "string" ? body.key.trim().toLowerCase() : "";
    const enabled = body.enabled;

    if (!key) {
      return NextResponse.json({ error: "key is required" }, { status: 400 });
    }
    if (!(enabled === true || enabled === false || enabled === null)) {
      return NextResponse.json(
        { error: "enabled must be true, false, or null (clear override)" },
        { status: 400 }
      );
    }

    await dbConnect();
    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const feature = await Feature.findOne({ key });
    if (!feature) {
      return NextResponse.json({ error: "Feature not found" }, { status: 404 });
    }

    if (!user.featureOverrides) {
      user.featureOverrides = new Map();
    }
    const map =
      user.featureOverrides instanceof Map
        ? user.featureOverrides
        : new Map(Object.entries(user.featureOverrides as Record<string, boolean>));

    if (enabled === null) {
      map.delete(key);
    } else {
      map.set(key, enabled);
    }
    user.featureOverrides = map;
    user.markModified("featureOverrides");
    await user.save();

    return NextResponse.json({
      key,
      override: enabled,
      effective: evaluateRemoteFeatureForUser({ user, feature }),
      featureOverrides: featureOverridesToObject(map),
    });
  } catch (error) {
    console.error("Error updating user feature override:", error);
    return NextResponse.json(
      { error: "Failed to update user feature" },
      { status: 500 }
    );
  }
}
