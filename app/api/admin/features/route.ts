import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import Feature from "@/models/Feature";
import { requireAdminApi } from "@/lib/auth/admin";
import {
  isFeatureAudienceMode,
  resolveFeatureAudience,
  userTypesFromAudience,
} from "@/lib/features/audience";
import { normalizeFeatureWritePayload } from "@/lib/features/admin-feature-payload";

function serializeFeature(feature: InstanceType<typeof Feature>) {
  const obj = feature.toObject();
  return {
    ...obj,
    _id: String(feature._id),
    audience: resolveFeatureAudience(feature),
  };
}

/** GET /api/admin/features — list all remote feature flags */
export async function GET() {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await dbConnect();
    const features = await Feature.find({}).sort({ createdAt: -1 });
    return NextResponse.json(features.map(serializeFeature));
  } catch (error) {
    console.error("Error getting features:", error);
    return NextResponse.json(
      { error: "Failed to get features" },
      { status: 500 }
    );
  }
}

/** POST /api/admin/features — create a feature flag */
export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const raw = await request.json();
    const { data, error } = normalizeFeatureWritePayload(raw, { partial: false });
    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }

    const audience = isFeatureAudienceMode(data.audience)
      ? data.audience
      : "all";
    const platforms = data.platforms ?? ["web"];
    const userTypes = data.userTypes ?? userTypesFromAudience(audience);

    if (!data.key || !data.name || !data.description) {
      return NextResponse.json(
        { error: "Missing required fields: key, name, description" },
        { status: 400 }
      );
    }
    if (platforms.length === 0) {
      return NextResponse.json(
        { error: "At least one platform is required" },
        { status: 400 }
      );
    }

    await dbConnect();

    const existing = await Feature.findOne({ key: data.key });
    if (existing) {
      return NextResponse.json(
        { error: "Feature with this key already exists" },
        { status: 409 }
      );
    }

    const adminEmail = auth.session?.user?.email || "admin";
    const feature = new Feature({
      key: data.key,
      name: data.name,
      description: data.description,
      enabled: data.enabled ?? false,
      audience,
      platforms,
      userTypes,
      rolloutPercentage: data.rolloutPercentage ?? 100,
      targetUsers: data.targetUsers ?? [],
      excludeUsers: data.excludeUsers ?? [],
      metadata: data.metadata ?? {},
      createdBy: adminEmail,
      lastModifiedBy: adminEmail,
    });

    await feature.save();
    return NextResponse.json(serializeFeature(feature), { status: 201 });
  } catch (error) {
    console.error("Error creating feature:", error);
    return NextResponse.json(
      { error: "Failed to create feature" },
      { status: 500 }
    );
  }
}
