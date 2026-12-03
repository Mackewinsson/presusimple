const mockGetPushSubscribers = jest.fn();
const mockPruneStalePushSubscriptions = jest.fn();
const mockSendNotificationToRecipients = jest.fn();

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("@/lib/admin/notification-recipients", () => ({
  getPushSubscribers: (...args: unknown[]) => mockGetPushSubscribers(...args),
  pruneStalePushSubscriptions: (...args: unknown[]) =>
    mockPruneStalePushSubscriptions(...args),
}));

jest.mock("@/lib/notifications", () => {
  const actual = jest.requireActual("@/lib/notifications");
  return {
    ...actual,
    sendNotificationToRecipients: (...args: unknown[]) =>
      mockSendNotificationToRecipients(...args),
  };
});

import {
  buildDailyReminderPayload,
  resolveReminderSlot,
  sendDailyExpenseReminders,
} from "@/lib/notifications/daily-reminder";
import { GET } from "@/app/api/cron/daily-expense-reminder/route";

function createCronRequest(options?: { authHeader?: string; slot?: string }) {
  const headers = new Map<string, string>();
  if (options?.authHeader) {
    headers.set("authorization", options.authHeader);
  }
  const searchParams = new URLSearchParams();
  if (options?.slot) {
    searchParams.set("slot", options.slot);
  }

  return {
    headers: {
      get: (key: string) => headers.get(key.toLowerCase()) ?? null,
    },
    nextUrl: {
      searchParams,
    },
  } as any;
}

describe("daily expense reminder notifications", () => {
  const originalCronSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CRON_SECRET = "test-cron-secret";
  });

  afterAll(() => {
    process.env.CRON_SECRET = originalCronSecret;
  });

  it("resolves morning, afternoon, and evening slots based on Europe/Madrid time", () => {
    expect(resolveReminderSlot(null, new Date("2026-12-02T08:30:00Z"))).toBe("morning");
    expect(resolveReminderSlot(null, new Date("2026-12-02T13:30:00Z"))).toBe("afternoon");
    expect(resolveReminderSlot(null, new Date("2026-12-02T19:30:00Z"))).toBe("evening");
    expect(resolveReminderSlot("morning", new Date("2026-12-02T19:30:00Z"))).toBe("morning");
  });

  it("builds unique per-slot payloads pointing to canonical /budget URL", () => {
    const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://www.presusimple.online";
    try {
      const payload = buildDailyReminderPayload("evening", new Date("2026-12-02T19:30:00Z"));
      expect(payload.url).toBe("https://www.presusimple.online/budget");
      expect(payload.defaultActionUrl).toBe("https://www.presusimple.online/budget");
      expect(payload.tag).toBe("daily-expense-reminder-2026-12-02-evening");
      expect(payload.renotify).toBe(true);
      expect(payload.body).toContain("gastos de hoy");
    } finally {
      process.env.NEXT_PUBLIC_APP_URL = prevAppUrl;
    }
  });

  it("sends reminders to active subscribers and prunes stale 410/404 subscriptions", async () => {
    mockGetPushSubscribers.mockResolvedValue([
      { userId: "u1", subscription: { endpoint: "https://push.example/1" } },
      { userId: "u2", subscription: { endpoint: "https://push.example/2" } },
    ]);
    mockSendNotificationToRecipients.mockResolvedValue({
      success: false,
      sent: 1,
      failed: 1,
      errors: ["Subscription expired"],
      failures: [{ userId: "u2", error: "Subscription expired", statusCode: 410 }],
    });
    mockPruneStalePushSubscriptions.mockResolvedValue(1);

    const summary = await sendDailyExpenseReminders({
      slot: "afternoon",
      now: new Date("2026-12-02T13:30:00Z"),
    });

    expect(summary).toEqual({
      slot: "afternoon",
      subscribers: 2,
      sent: 1,
      failed: 1,
      pruned: 1,
    });
    expect(mockPruneStalePushSubscriptions).toHaveBeenCalledWith(["u2"]);
  });

  it("rejects unauthorized cron requests with 401 and allows authorized Bearer token", async () => {
    const unauthRes = await GET(createCronRequest({ authHeader: "Bearer wrong" }));
    expect(unauthRes.status).toBe(401);

    mockGetPushSubscribers.mockResolvedValue([]);
    const okRes = await GET(
      createCronRequest({ authHeader: "Bearer test-cron-secret", slot: "morning" })
    );
    const data = await okRes.json();

    expect(okRes.status).toBe(200);
    expect(data.slot).toBe("morning");
    expect(data.subscribers).toBe(0);
  });
});
