import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import Feature from "@/models/Feature";
import { requireAdminApi } from "@/lib/auth/admin";
import { resolveFeatureAudience } from "@/lib/features/audience";
import { normalizeFeatureWritePayload } from "@/lib/features/admin-feature-payload";

function serializeFeature(feature: InstanceType<typeof Feature>) {
  const obj = feature.toObject();
  return {
    ...obj,
    _id: String(feature._id),
    audience: resolveFeatureAudience(feature),
  };
}

/** GET /api/admin/features/[key] */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await dbConnect();
    const { key } = await params;
    const feature = await Feature.findOne({ key: key.toLowerCase() });
    if (!feature) {
      return NextResponse.json({ error: "Feature not found" }, { status: 404 });
    }
    return NextResponse.json(serializeFeature(feature));
  } catch (error) {
    console.error("Error getting feature:", error);
    return NextResponse.json(
      { error: "Failed to get feature" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/features/[key]
 * Supports partial updates (e.g. toggle `{ enabled }` only) without wiping other fields.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const raw = await request.json();
    const { data, error } = normalizeFeatureWritePayload(raw, { partial: true });
    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }

    await dbConnect();
    const { key } = await params;
    const existing = await Feature.findOne({ key: key.toLowerCase() });
    if (!existing) {
      return NextResponse.json({ error: "Feature not found" }, { status: 404 });
    }

    const adminEmail = auth.session?.user?.email || "admin";
    if (data.name !== undefined) existing.name = data.name;
    if (data.description !== undefined) existing.description = data.description;
    if (data.enabled !== undefined) existing.enabled = data.enabled;
    if (data.audience !== undefined) {
      existing.audience = data.audience;
      existing.userTypes = data.userTypes ?? existing.userTypes;
    } else if (data.userTypes !== undefined) {
      existing.userTypes = data.userTypes;
    }
    if (data.platforms !== undefined) existing.platforms = data.platforms;
    if (data.rolloutPercentage !== undefined) {
      existing.rolloutPercentage = data.rolloutPercentage;
    }
    if (data.targetUsers !== undefined) existing.targetUsers = data.targetUsers;
    if (data.excludeUsers !== undefined) existing.excludeUsers = data.excludeUsers;
    if (data.metadata !== undefined) existing.metadata = data.metadata;
    existing.lastModifiedBy = adminEmail;

    await existing.save();
    return NextResponse.json(serializeFeature(existing));
  } catch (error) {
    console.error("Error updating feature:", error);
    return NextResponse.json(
      { error: "Failed to update feature" },
      { status: 500 }
    );
  }
}

/** DELETE /api/admin/features/[key] */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await dbConnect();
    const { key } = await params;
    const feature = await Feature.findOneAndDelete({ key: key.toLowerCase() });
    if (!feature) {
      return NextResponse.json({ error: "Feature not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting feature:", error);
    return NextResponse.json(
      { error: "Failed to delete feature" },
      { status: 500 }
    );
  }
}
