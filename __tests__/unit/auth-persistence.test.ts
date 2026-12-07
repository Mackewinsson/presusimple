jest.mock("next-auth/providers/google", () => ({
  __esModule: true,
  default: jest.fn(() => ({ id: "google", name: "Google", type: "oauth" })),
}));

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {},
}));

jest.mock("@/lib/email", () => ({
  sendWelcomeEmail: jest.fn(),
}));

jest.mock("next-auth/jwt", () => ({
  getToken: jest.fn(),
}));

import { authOptions, getSharedCookieDomain } from "@/lib/auth";
import { getCanonicalRedirectUrl } from "@/middleware";

describe("auth session persistence & canonical host", () => {
  const originalNextAuthUrl = process.env.NEXTAUTH_URL;

  afterEach(() => {
    process.env.NEXTAUTH_URL = originalNextAuthUrl;
  });

  it("derives shared cookie domain for HTTPS production domains", () => {
    expect(getSharedCookieDomain("https://www.sinfuga.com")).toBe(".sinfuga.com");
    expect(getSharedCookieDomain("https://sinfuga.com")).toBe(".sinfuga.com");
    expect(getSharedCookieDomain("http://localhost:3000")).toBeUndefined();
    expect(getSharedCookieDomain("https://178.105.118.167")).toBeUndefined();
  });

  it("configures 30-day JWT session persistence", () => {
    expect(authOptions.session.strategy).toBe("jwt");
    expect(authOptions.session.maxAge).toBe(30 * 24 * 60 * 60);
    expect(authOptions.jwt.maxAge).toBe(30 * 24 * 60 * 60);
  });

  it("redirects bare apex domain to canonical www domain preserving path and query", () => {
    process.env.NEXTAUTH_URL = "https://www.sinfuga.com";

    const apexReq = {
      method: "GET",
      headers: new Map([["x-forwarded-host", "sinfuga.com"]]),
      nextUrl: {
        hostname: "sinfuga.com",
        pathname: "/budget",
        search: "?ref=ABC123",
      },
    } as any;

    const redirectUrl = getCanonicalRedirectUrl(apexReq);
    expect(redirectUrl?.toString()).toBe("https://www.sinfuga.com/budget?ref=ABC123");

    const wwwReq = {
      method: "GET",
      headers: new Map([["x-forwarded-host", "www.sinfuga.com"]]),
      nextUrl: {
        hostname: "www.sinfuga.com",
        pathname: "/budget",
        search: "",
      },
    } as any;

    expect(getCanonicalRedirectUrl(wwwReq)).toBeNull();
  });

  it("redirects legacy presusimple domains and www to sinfuga.com preserving path and query", () => {
    process.env.NEXTAUTH_URL = "https://sinfuga.com";

    for (const legacyHost of [
      "presusimple.com",
      "www.presusimple.com",
      "presusimple.online",
      "www.presusimple.online",
      "www.sinfuga.com",
    ]) {
      const req = {
        method: "GET",
        headers: new Map([["x-forwarded-host", legacyHost]]),
        nextUrl: {
          hostname: legacyHost,
          pathname: "/blog/how-to-make-a-monthly-budget",
          search: "?utm_source=gsc",
        },
      } as any;

      expect(getCanonicalRedirectUrl(req)?.toString()).toBe(
        "https://sinfuga.com/blog/how-to-make-a-monthly-budget?utm_source=gsc"
      );
    }
  });
});
