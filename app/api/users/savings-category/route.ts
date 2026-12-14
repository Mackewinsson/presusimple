import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireAuth } from "@/lib/auth-middleware";
import { dbConnect } from "@/lib/mongoose";
import User from "@/models/User";

async function resolveUserEmail(
  request: NextRequest
): Promise<{ email: string } | { error: NextResponse | Response }> {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const authResult = requireAuth(request);
    if ("error" in authResult) {
      return { error: authResult.error };
    }
    return { email: authResult.user.email };
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { email: session.user.email };
}

/**
 * GET /api/users/savings-category
 * Returns whether the savings category feature is enabled for the user.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await resolveUserEmail(request);
    if ("error" in auth) return auth.error;

    await dbConnect();
    const userDoc = await User.findOne({ email: auth.email });
    if (!userDoc) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const savingsCategoryEnabled = userDoc.savingsCategoryEnabled !== false;

    return NextResponse.json({ savingsCategoryEnabled });
  } catch (error) {
    console.error("Error getting savings category setting:", error);
    return NextResponse.json(
      { error: "Failed to get savings category setting" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/users/savings-category
 * Body: { savingsCategoryEnabled: boolean }
 */
export async function PUT(request: NextRequest) {
  try {
    const auth = await resolveUserEmail(request);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const { savingsCategoryEnabled } = body;

    if (typeof savingsCategoryEnabled !== "boolean") {
      return NextResponse.json(
        { error: "savingsCategoryEnabled must be a boolean" },
        { status: 400 }
      );
    }

    await dbConnect();

    const updatedUser = await User.findOneAndUpdate(
      { email: auth.email },
      { savingsCategoryEnabled },
      { new: true }
    );

    if (!updatedUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      savingsCategoryEnabled: updatedUser.savingsCategoryEnabled !== false,
    });
  } catch (error) {
    console.error("Error updating savings category setting:", error);
    return NextResponse.json(
      { error: "Failed to update savings category setting" },
      { status: 500 }
    );
  }
}
