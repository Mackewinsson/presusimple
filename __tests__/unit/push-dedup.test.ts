const mockFind = jest.fn();
const mockUpdateMany = jest.fn();
const mockFindOneAndUpdate = jest.fn();
const mockGetServerSession = jest.fn();

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

jest.mock("@/lib/auth", () => ({
  authOptions: {},
}));

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    find: (...args: unknown[]) => mockFind(...args),
    updateMany: (...args: unknown[]) => mockUpdateMany(...args),
    findOneAndUpdate: (...args: unknown[]) => mockFindOneAndUpdate(...args),
  },
}));

import { getPushSubscribers } from "@/lib/admin/notification-recipients";
import { buildWebPushPayload } from "@/lib/notifications";
import { POST as subscribePost } from "@/app/api/notifications/subscribe/route";

describe("push notification deduplication and action safety", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("deduplicates subscribers sharing the same push endpoint", async () => {
    const mockLean = jest.fn().mockResolvedValue([
      {
        _id: "u-latest",
        pushSubscription: { endpoint: "https://push.example/shared" },
      },
      {
        _id: "u-older",
        pushSubscription: { endpoint: "https://push.example/shared" },
      },
      {
        _id: "u-other",
        pushSubscription: { endpoint: "https://push.example/unique" },
      },
      {
        _id: "u-empty",
        pushSubscription: { endpoint: "   " },
      },
    ]);
    const mockSort = jest.fn().mockReturnValue({ lean: mockLean });
    const mockSelect = jest.fn().mockReturnValue({ sort: mockSort });
    mockFind.mockReturnValue({ select: mockSelect });

    const subscribers = await getPushSubscribers();

    expect(mockSort).toHaveBeenCalledWith({ lastNotificationUpdate: -1 });
    expect(subscribers).toEqual([
      {
        userId: "u-latest",
        subscription: { endpoint: "https://push.example/shared" },
      },
      {
        userId: "u-other",
        subscription: { endpoint: "https://push.example/unique" },
      },
    ]);
  });

  it("does not attach a url to dismiss actions in buildWebPushPayload", () => {
    const payload = buildWebPushPayload({
      title: "Reminder",
      body: "Log expenses",
      url: "/budget",
      actions: [
        { action: "open_budget", title: "Open", url: "/budget" },
        { action: "dismiss", title: "Later", url: "/budget" },
      ],
    });

    expect(payload.data.actionUrls).toEqual({
      open_budget: expect.stringContaining("/budget"),
    });
    expect(payload.data.actionUrls.dismiss).toBeUndefined();
    expect(
      payload.options.actions.find((a) => a.action === "dismiss")?.url
    ).toBeUndefined();
  });

  it("unsets duplicate endpoint on other user accounts when subscribing", async () => {
    mockGetServerSession.mockResolvedValue({
      user: { email: "new@example.com" },
    });
    mockUpdateMany.mockResolvedValue({ modifiedCount: 1 });
    mockFindOneAndUpdate.mockResolvedValue({ email: "new@example.com" });

    const req = {
      json: async () => ({
        endpoint: "https://push.example/device-1",
        keys: { p256dh: "k1", auth: "a1" },
      }),
    } as any;

    const res = await subscribePost(req);
    expect(res.status).toBe(200);
    expect(mockUpdateMany).toHaveBeenCalledWith(
      {
        email: { $ne: "new@example.com" },
        "pushSubscription.endpoint": "https://push.example/device-1",
      },
      {
        $unset: { pushSubscription: 1 },
        $set: {
          notificationEnabled: false,
          lastNotificationUpdate: expect.any(Date),
        },
      }
    );
  });

  it.each([
    ["MongoDB operator object", { $ne: null }],
    ["whitespace string", "   "],
    ["invalid URL", "not-a-valid-url"],
    ["non-http protocol", "javascript:alert(1)"],
  ])(
    "rejects invalid subscribe endpoint (%s) without touching database",
    async (_label, badEndpoint) => {
      mockGetServerSession.mockResolvedValue({
        user: { email: "user@example.com" },
      });

      const req = {
        json: async () => ({
          endpoint: badEndpoint,
          keys: { p256dh: "k1", auth: "a1" },
        }),
      } as any;

      const res = await subscribePost(req);
      expect(res.status).toBe(400);
      expect(mockUpdateMany).not.toHaveBeenCalled();
      expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
    }
  );
});
