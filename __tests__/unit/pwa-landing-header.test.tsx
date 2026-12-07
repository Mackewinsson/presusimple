/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import PWALandingPage from "@/components/PWALandingPage";

let mockShouldShowPWAFirst = false;
let mockIsMobile = true;
let mockSession: { user: { email: string } } | null = null;

jest.mock("next-auth/react", () => ({
  useSession: () => ({
    data: mockSession,
    status: mockSession ? "authenticated" : "unauthenticated",
  }),
  signOut: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("@/hooks/useViewport", () => ({
  useViewport: () => ({ isMobile: mockIsMobile }),
}));

jest.mock("@/hooks/usePWAStatus", () => ({
  usePWAStatus: () => ({
    shouldShowPWAFirst: mockShouldShowPWAFirst,
    isInstallable: false,
    installBenefits: { common: ["Offline support"], platform: [] },
    installInstructions: [],
    pwaInstall: {
      deferredPrompt: null,
      handleInstall: jest.fn(),
    },
  }),
}));

jest.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  useLocale: () => "en",
}));

jest.mock("@/components/ThemeProvider", () => ({
  useTheme: () => ({ theme: "dark", toggleTheme: jest.fn() }),
}));

jest.mock("@/components/referral/ReferralInviteBanner", () => ({
  ReferralInviteBanner: () => null,
}));

jest.mock("@/components/marketing/LandingFaq", () => ({
  LandingFaq: () => null,
}));

describe("PWALandingPage mobile hamburger menu", () => {
  beforeEach(() => {
    mockShouldShowPWAFirst = false;
    mockIsMobile = true;
    mockSession = null;
  });

  it("toggles the mobile menu in standard landing view", () => {
    render(<PWALandingPage />);

    const toggle = screen.getByRole("button", { name: "Toggle menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const initialLaunchCount = screen.getAllByText("launchApp").length;

    fireEvent.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByText("launchApp")).toHaveLength(initialLaunchCount + 1);
    expect(screen.getAllByText("EN")).toHaveLength(2);
    expect(screen.getAllByText("ES")).toHaveLength(2);
  });

  it("does not show PWA-first install screen when logged out", () => {
    mockShouldShowPWAFirst = true;
    mockSession = null;
    render(<PWALandingPage />);

    expect(screen.queryByText("installSinFuga")).toBeNull();
    expect(screen.getByText("sinfugaHeroTitle")).toBeTruthy();
  });

  it("toggles the mobile menu in PWA-first mobile view when logged in", () => {
    mockShouldShowPWAFirst = true;
    mockSession = { user: { email: "user@example.com" } };
    render(<PWALandingPage />);

    expect(screen.getByText("installSinFuga")).toBeTruthy();
    expect(screen.queryByText("EN")).toBeNull();
    expect(screen.queryByText("ES")).toBeNull();

    const toggle = screen.getByRole("button", { name: "Toggle menu" });
    fireEvent.click(toggle);

    expect(screen.getByText("EN")).toBeTruthy();
    expect(screen.getByText("ES")).toBeTruthy();
    expect(screen.getByLabelText("Toggle theme")).toBeTruthy();
  });
});
