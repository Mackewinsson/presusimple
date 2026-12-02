import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import { requireAdminApi } from "@/lib/auth/admin";
import User from "@/models/User";
import {
  buildDailyReminderPayload,
  resolveReminderSlot,
  sendDailyExpenseReminders,
} from "@/lib/notifications/daily-reminder";
import {
  isStaleSubscriptionError,
  sendNotificationToUser,
} from "@/lib/notifications";
import { pruneStalePushSubscriptions } from "@/lib/admin/notification-recipients";
import { recordNotificationBroadcast } from "@/lib/admin/notification-broadcast";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const target = body?.target === "all" ? "all" : "self";
    const slotParam = typeof body?.slot === "string" ? body.slot : null;
    const slot = resolveReminderSlot(slotParam);

    await dbConnect();

    if (target === "self") {
      const adminEmail = auth.session.user.email;
      const user = await User.findOne({ email: adminEmail }).select(
        "_id pushSubscription"
      );

      if (!user?.pushSubscription) {
        return NextResponse.json(
          {
            error:
              "Your account does not have an active push subscription. Enable notifications in the app first.",
            needsResubscribe: true,
          },
          { status: 400 }
        );
      }

      const payload = buildDailyReminderPayload(slot);
      const result = await sendNotificationToUser(user.pushSubscription, payload);

      if (!result.success) {
        if (isStaleSubscriptionError(result.statusCode)) {
          await pruneStalePushSubscriptions([String(user._id)]);
          return NextResponse.json(
            {
              error:
                "Your push subscription expired. Re-enable notifications in the app and try again.",
              needsResubscribe: true,
            },
            { status: 410 }
          );
        }

        return NextResponse.json(
          { error: result.error || "Failed to send test reminder" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        target: "self",
        slot,
        sent: 1,
        failed: 0,
        pruned: 0,
        message: `Test reminder (${slot}) sent to your device`,
      });
    }

    const summary = await sendDailyExpenseReminders({ slot });

    if (summary.subscribers === 0) {
      return NextResponse.json(
        { error: "No users subscribed to push notifications" },
        { status: 400 }
      );
    }

    const payload = buildDailyReminderPayload(summary.slot);
    await recordNotificationBroadcast({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/budget",
      sentBy: auth.session.user.email!,
      recipientCount: summary.subscribers,
      result: {
        success: summary.failed === 0,
        sent: summary.sent,
        failed: summary.failed,
        errors: [],
        failures: [],
      },
    });

    return NextResponse.json({
      success: summary.failed === 0,
      target: "all",
      ...summary,
      message: `Daily reminder (${summary.slot}) sent to ${summary.sent}/${summary.subscribers} subscribers`,
    });
  } catch (error) {
    console.error("[admin/notifications/daily-reminder] Error:", error);
    return NextResponse.json(
      { error: "Failed to send daily reminder" },
      { status: 500 }
    );
  }
}
