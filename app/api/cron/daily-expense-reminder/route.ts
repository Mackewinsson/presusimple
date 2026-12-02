import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { sendDailyExpenseReminders } from "@/lib/notifications/daily-reminder";

async function handleReminderCron(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await dbConnect();
    const slot = request.nextUrl?.searchParams?.get("slot") ?? null;
    const summary = await sendDailyExpenseReminders({ slot });

    return NextResponse.json({
      message: "Daily expense reminders processed",
      ...summary,
    });
  } catch (error) {
    console.error("[cron/daily-expense-reminder] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleReminderCron(request);
}

export async function POST(request: NextRequest) {
  return handleReminderCron(request);
}
