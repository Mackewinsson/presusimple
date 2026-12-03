const mockRequireAdminApi = jest.fn();
const mockFindOne = jest.fn();
const mockSendNotificationToUser = jest.fn();
const mockSendDailyExpenseReminders = jest.fn();
const mockPruneStalePushSubscriptions = jest.fn();
const mockRecordNotificationBroadcast = jest.fn();

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("@/lib/auth/admin", () => ({
  requireAdminApi: () => mockRequireAdminApi(),
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    findOne: (...args: unknown[]) => ({
      select: () => mockFindOne(...args),
    }),
  },
}));

jest.mock("@/lib/notifications", () => {
  const actual = jest.requireActual("@/lib/notifications");
  return {
    ...actual,
    sendNotificationToUser: (...args: unknown[]) =>
      mockSendNotificationToUser(...args),
    isStaleSubscriptionError: (statusCode?: number) =>
      statusCode === 404 || statusCode === 410,
  };
});

jest.mock("@/lib/notifications/daily-reminder", () => {
  const actual = jest.requireActual("@/lib/notifications/daily-reminder");
  return {
    ...actual,
    sendDailyExpenseReminders: (...args: unknown[]) =>
      mockSendDailyExpenseReminders(...args),
  };
});

jest.mock("@/lib/admin/notification-recipients", () => ({
  pruneStalePushSubscriptions: (...args: unknown[]) =>
    mockPruneStalePushSubscriptions(...args),
}));

jest.mock("@/lib/admin/notification-broadcast", () => ({
  recordNotificationBroadcast: (...args: unknown[]) =>
    mockRecordNotificationBroadcast(...args),
}));

import { POST } from "@/app/api/admin/notifications/daily-reminder/route";

function createRequest(body: Record<string, unknown>) {
  return {
    json: async () => body,
  } as any;
}

describe("POST /api/admin/notifications/daily-reminder", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAdminApi.mockResolvedValue({
      session: { user: { email: "admin@example.com", isAdmin: true } },
    });
  });

  it("returns 401 when caller is not an admin", async () => {
    mockRequireAdminApi.mockResolvedValue({ error: "Unauthorized", status: 401 });

    const res = await POST(createRequest({ target: "self" }));
    expect(res.status).toBe(401);
  });

  it("sends test daily reminder to admin device when target is self", async () => {
    mockFindOne.mockResolvedValue({
      _id: "admin1",
      pushSubscription: { endpoint: "https://push.example/admin" },
    });
    mockSendNotificationToUser.mockResolvedValue({ success: true });

    const res = await POST(createRequest({ target: "self", slot: "morning" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.target).toBe("self");
    expect(data.slot).toBe("morning");
    expect(data.sent).toBe(1);
    expect(mockSendNotificationToUser).toHaveBeenCalledWith(
      { endpoint: "https://push.example/admin" },
      expect.objectContaining({
        url: "/budget",
        title: "Presusimple · Buenos días",
      })
    );
  });

  it("prunes expired subscription and returns 410 on self test", async () => {
    mockFindOne.mockResolvedValue({
      _id: "admin1",
      pushSubscription: { endpoint: "https://push.example/expired" },
    });
    mockSendNotificationToUser.mockResolvedValue({
      success: false,
      statusCode: 410,
      error: "Subscription expired",
    });

    const res = await POST(createRequest({ target: "self", slot: "evening" }));
    const data = await res.json();

    expect(res.status).toBe(410);
    expect(data.needsResubscribe).toBe(true);
    expect(mockPruneStalePushSubscriptions).toHaveBeenCalledWith(["admin1"]);
  });

  it("broadcasts daily reminder to all subscribers and records history", async () => {
    mockSendDailyExpenseReminders.mockResolvedValue({
      slot: "afternoon",
      subscribers: 5,
      sent: 4,
      failed: 1,
      pruned: 1,
    });

    const res = await POST(createRequest({ target: "all", slot: "afternoon" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.target).toBe("all");
    expect(data.sent).toBe(4);
    expect(mockRecordNotificationBroadcast).toHaveBeenCalledWith(
      expect.objectContaining({
        sentBy: "admin@example.com",
        recipientCount: 5,
      })
    );
  });
});
