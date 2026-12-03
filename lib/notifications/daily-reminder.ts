import {
  NotificationPayload,
  resolveNotificationUrl,
  sendNotificationToRecipients,
} from "@/lib/notifications";
import {
  getPushSubscribers,
  pruneStalePushSubscriptions,
} from "@/lib/admin/notification-recipients";

export type ReminderSlot = "morning" | "afternoon" | "evening";

const REMINDER_COPY: Record<
  ReminderSlot,
  { title: string; body: string }
> = {
  morning: {
    title: "Presusimple · Buenos días",
    body: "¿Ya anotaste tus primeros gastos de hoy? Actualiza tu presupuesto en segundos.",
  },
  afternoon: {
    title: "Presusimple · Recordatorio de hoy",
    body: "Actualiza tu presupuesto con los gastos que llevas hoy.",
  },
  evening: {
    title: "Presusimple · Cierre del día",
    body: "No olvides registrar tus gastos de hoy para mantener tu presupuesto al día.",
  },
};

function getMadridHour(now: Date): number {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    hour12: false,
  }).format(now);
  return parseInt(formatted, 10);
}

export function resolveReminderSlot(
  slotParam?: string | null,
  now: Date = new Date()
): ReminderSlot {
  if (
    slotParam === "morning" ||
    slotParam === "afternoon" ||
    slotParam === "evening"
  ) {
    return slotParam;
  }

  const hour = getMadridHour(now);
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

export function buildDailyReminderPayload(
  slot: ReminderSlot,
  now: Date = new Date()
): NotificationPayload {
  const dateKey = now.toISOString().slice(0, 10);
  const copy = REMINDER_COPY[slot];
  const budgetUrl = resolveNotificationUrl("/budget");

  return {
    title: copy.title,
    body: copy.body,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-72x72.png",
    url: budgetUrl,
    defaultActionUrl: budgetUrl,
    tag: `daily-expense-reminder-${dateKey}-${slot}`,
    renotify: true,
    mutable: true,
    data: {
      type: "daily_expense_reminder",
      slot,
      date: dateKey,
    },
    actions: [
      {
        action: "open_budget",
        title: "Actualizar gastos",
        url: budgetUrl,
      },
      {
        action: "dismiss",
        title: "Después",
      },
    ],
  };
}

export interface DailyReminderSummary {
  slot: ReminderSlot;
  subscribers: number;
  sent: number;
  failed: number;
  pruned: number;
}

export async function sendDailyExpenseReminders(options?: {
  slot?: string | null;
  now?: Date;
}): Promise<DailyReminderSummary> {
  const now = options?.now ?? new Date();
  const slot = resolveReminderSlot(options?.slot, now);
  const subscribers = await getPushSubscribers();

  if (subscribers.length === 0) {
    return { slot, subscribers: 0, sent: 0, failed: 0, pruned: 0 };
  }

  const payload = buildDailyReminderPayload(slot, now);
  const batchResult = await sendNotificationToRecipients(subscribers, payload);

  const staleUserIds = batchResult.failures
    .filter((f) => f.statusCode === 404 || f.statusCode === 410)
    .map((f) => f.userId);

  const pruned = await pruneStalePushSubscriptions(staleUserIds);

  return {
    slot,
    subscribers: subscribers.length,
    sent: batchResult.sent,
    failed: batchResult.failed,
    pruned,
  };
}
