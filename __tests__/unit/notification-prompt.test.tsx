/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, act } from "@testing-library/react";
import NotificationPrompt from "@/components/NotificationPrompt";

let mockNotificationsState = {
  permission: "default" as NotificationPermission,
  isSupported: true,
  isSubscribed: false,
  isCheckingSubscription: false,
  subscription: null as PushSubscription | null,
  isLoading: false,
  error: null as string | null,
  requestPermission: jest.fn(),
  subscribe: jest.fn(),
  enableNotifications: jest.fn(),
  unsubscribe: jest.fn(),
  sendTestNotification: jest.fn(),
  clearError: jest.fn(),
};

let mockBudgetState = {
  hasBudget: true,
  isLoading: false,
  error: null as string | null,
};

jest.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => mockNotificationsState,
}));

jest.mock("@/hooks/useBudgetStatus", () => ({
  useBudgetStatus: () => mockBudgetState,
}));

jest.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { email: "user@example.com" } },
    status: "authenticated",
  }),
}));

jest.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe("NotificationPrompt", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    mockNotificationsState = {
      permission: "default",
      isSupported: true,
      isSubscribed: false,
      isCheckingSubscription: false,
      subscription: null,
      isLoading: false,
      error: null,
      requestPermission: jest.fn(),
      subscribe: jest.fn(),
      enableNotifications: jest.fn(),
      unsubscribe: jest.fn(),
      sendTestNotification: jest.fn(),
      clearError: jest.fn(),
    };
    mockBudgetState = {
      hasBudget: true,
      isLoading: false,
      error: null,
    };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows after 2s when permission is default and user is not subscribed", () => {
    render(<NotificationPrompt />);

    expect(screen.queryByText("stayUpdated")).toBeNull();

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(screen.getByText("stayUpdated")).toBeTruthy();
  });

  it("does not show when user is already subscribed", () => {
    mockNotificationsState.isSubscribed = true;
    mockNotificationsState.permission = "granted";

    render(<NotificationPrompt />);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.queryByText("stayUpdated")).toBeNull();
  });

  it("does not show when permission is already granted even if subscription check returned false", () => {
    mockNotificationsState.permission = "granted";
    mockNotificationsState.isSubscribed = false;

    render(<NotificationPrompt />);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.queryByText("stayUpdated")).toBeNull();
  });

  it("does not show when permission is denied", () => {
    mockNotificationsState.permission = "denied";

    render(<NotificationPrompt />);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.queryByText("stayUpdated")).toBeNull();
  });

  it("does not show while subscription status is still being checked", () => {
    mockNotificationsState.isCheckingSubscription = true;

    render(<NotificationPrompt />);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.queryByText("stayUpdated")).toBeNull();
  });

  it("does not show when user previously completed the prompt", () => {
    localStorage.setItem(
      "notification-prompt-completed-user@example.com",
      Date.now().toString()
    );

    render(<NotificationPrompt />);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.queryByText("stayUpdated")).toBeNull();
  });

  it("closes immediately if user becomes subscribed while prompt is visible", () => {
    const { rerender } = render(<NotificationPrompt />);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(screen.getByText("stayUpdated")).toBeTruthy();

    mockNotificationsState = {
      ...mockNotificationsState,
      isSubscribed: true,
      permission: "granted",
    };
    rerender(<NotificationPrompt />);

    expect(screen.queryByText("stayUpdated")).toBeNull();
  });
});
