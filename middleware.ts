import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { applyReferralCookie } from "@/lib/referrals/capture";

const LEGACY_REDIRECT_HOSTS = new Set([
  "presusimple.com",
  "www.presusimple.com",
  "presusimple.online",
  "www.presusimple.online",
]);

export function getCanonicalRedirectUrl(request: NextRequest): URL | null {
  const configuredAppUrl = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (!configuredAppUrl) return null;

  try {
    const canonical = new URL(configuredAppUrl);
    const requestHost =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      request.nextUrl.hostname;
    const bareRequestHost = requestHost.split(":")[0].toLowerCase();
    const canonicalHost = canonical.hostname.toLowerCase();

    if (request.method !== "GET" && request.method !== "HEAD") {
      return null;
    }

    const isLegacyHost =
      LEGACY_REDIRECT_HOSTS.has(bareRequestHost) &&
      bareRequestHost !== canonicalHost;
    const isApexToWww =
      bareRequestHost !== canonicalHost &&
      `www.${bareRequestHost}` === canonicalHost;
    const isWwwToApex =
      bareRequestHost !== canonicalHost &&
      bareRequestHost === `www.${canonicalHost}`;

    if (isLegacyHost || isApexToWww || isWwwToApex) {
      const target = new URL(
        `${request.nextUrl.pathname}${request.nextUrl.search}`,
        canonical.origin
      );
      return target;
    }
  } catch {
    return null;
  }

  return null;
}

export async function middleware(request: NextRequest) {
  const canonicalRedirect = getCanonicalRedirectUrl(request);
  if (canonicalRedirect) {
    return applyReferralCookie(
      request,
      NextResponse.redirect(canonicalRedirect, 301)
    );
  }

  const { pathname } = request.nextUrl;

  // Define protected routes
  const protectedRoutes = [
    "/budget",
    "/es/budget",
    "/dashboard",
    "/history",
    "/es/history",
    "/admin",
  ];
  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  );

  // Special handling for welcome page - allow access for authenticated users
  const isWelcomePage = pathname === "/budget/welcome";

  // Define auth routes
  const authRoutes = ["/auth"];
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));

  // Get the token
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // Redirect to login if accessing protected route without token (but not welcome page)
  if (isProtectedRoute && !token && !isWelcomePage) {
    const loginUrl = new URL("/auth/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return applyReferralCookie(request, NextResponse.redirect(loginUrl));
  }

  // Redirect to budget if accessing auth routes with valid token
  // But don't redirect if they're in the middle of the auth flow
  if (isAuthRoute && token && !pathname.includes("callback")) {
    return applyReferralCookie(
      request,
      NextResponse.redirect(new URL("/budget", request.url))
    );
  }

  // Redirect to budget if accessing home page with valid token (but not welcome page)
  if (pathname === "/" && token && !isWelcomePage) {
    return applyReferralCookie(
      request,
      NextResponse.redirect(new URL("/budget", request.url))
    );
  }

  // Add security headers
  const response = NextResponse.next();
  
  // Security headers
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "origin-when-cross-origin");
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:;"
  );
  
  // Prevent browsers/PWAs from serving stale HTML referencing old CSS/JS build hashes
  response.headers.set("Cache-Control", "no-cache, must-revalidate");
  response.headers.set("Vary", "Accept-Encoding, User-Agent");

  return applyReferralCookie(request, response);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.json|workbox-.*|worker-.*|icons/|splash/).*)",
  ],
}; 