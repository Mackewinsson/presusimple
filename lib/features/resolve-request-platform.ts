import type { NextRequest } from "next/server";

export type FeaturePlatform = "web" | "mobile";

/**
 * Resolve feature platform for a request.
 * Bearer JWT (mobile/API) defaults to mobile unless ?platform= overrides.
 * Cookie/session (web) defaults to web unless ?platform= overrides.
 */
export function resolveRequestFeaturePlatform(
  request: NextRequest
): FeaturePlatform {
  try {
    if (request.url) {
      const fromQuery = new URL(request.url).searchParams.get("platform");
      if (fromQuery === "web" || fromQuery === "mobile") {
        return fromQuery;
      }
    }
  } catch {
    // Invalid/missing URL in tests or edge runtimes — fall through to defaults
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return "mobile";
  }

  return "web";
}
