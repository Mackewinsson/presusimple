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
    expect(getSharedCookieDomain("https://www.presusimple.online")).toBe(".presusimple.online");
    expect(getSharedCookieDomain("https://presusimple.online")).toBe(".presusimple.online");
    expect(getSharedCookieDomain("http://localhost:3000")).toBeUndefined();
    expect(getSharedCookieDomain("https://178.105.118.167")).toBeUndefined();
  });

  it("configures 30-day JWT session persistence", () => {
    expect(authOptions.session.strategy).toBe("jwt");
    expect(authOptions.session.maxAge).toBe(30 * 24 * 60 * 60);
    expect(authOptions.jwt.maxAge).toBe(30 * 24 * 60 * 60);
  });

  it("redirects bare apex domain to canonical www domain preserving path and query", () => {
    process.env.NEXTAUTH_URL = "https://www.presusimple.online";

    const apexReq = {
      method: "GET",
      headers: new Map([["x-forwarded-host", "presusimple.online"]]),
      nextUrl: {
        hostname: "presusimple.online",
        pathname: "/budget",
        search: "?ref=ABC123",
      },
    } as any;

    const redirectUrl = getCanonicalRedirectUrl(apexReq);
    expect(redirectUrl?.toString()).toBe("https://www.presusimple.online/budget?ref=ABC123");

    const wwwReq = {
      method: "GET",
      headers: new Map([["x-forwarded-host", "www.presusimple.online"]]),
      nextUrl: {
        hostname: "www.presusimple.online",
        pathname: "/budget",
        search: "",
      },
    } as any;

    expect(getCanonicalRedirectUrl(wwwReq)).toBeNull();
  });
});
