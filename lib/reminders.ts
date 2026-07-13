import prisma from "./db";

type ReminderJobResult = {
  scanned: number;
  queued: number;
  queuedIds: string[];
  sent: number;
  sentIds: string[];
  failed: number;
  failedIds: string[];
  ranAt: string;
};

const DUE_REMINDER_STATUSES = ["OPEN"] as const;

type ReminderForDelivery = {
  id: string;
  title: string;
  frequency: string | null;
  channel: string | null;
  due_date: Date | null;
  note: string | null;
};

type TelegramMessageInput = {
  chatId?: string | null;
  title: string;
  frequency?: string | null;
  dueDate?: Date | null;
  note?: string | null;
};

function parseTelegramChatId(note: string | null) {
  if (!note) return null;

  const match = note.match(/(?:chat_id|chatId|telegram_chat_id)\s*[:=]\s*(-?\d+)/i);
  return match?.[1] ?? null;
}

function getTelegramCredentials(note: string | null) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = parseTelegramChatId(note) ?? process.env.TELEGRAM_CHAT_ID ?? null;

  if (!token || !chatId) {
    return null;
  }

  return { token, chatId };
}

function getExplicitTelegramCredentials(chatId?: string | null) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const resolvedChatId = chatId?.trim() || process.env.TELEGRAM_CHAT_ID || null;

  if (!token || !resolvedChatId) {
    return null;
  }

  return { token, chatId: resolvedChatId };
}

function buildTelegramReminderMessage(reminder: ReminderForDelivery) {
  const dueLabel = reminder.due_date
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "full",
        timeStyle: "short",
      }).format(reminder.due_date)
    : "Tanpa tenggat waktu";

  return [
    "Pengingat Yayasan",
    `Judul: ${reminder.title}`,
    `Jadwal: ${dueLabel}`,
    `Frekuensi: ${reminder.frequency ?? "Tidak diatur"}`,
    reminder.note ? `Catatan: ${reminder.note}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

async function sendTelegramReminder(reminder: ReminderForDelivery) {
  const credentials = getTelegramCredentials(reminder.note);
  if (!credentials) {
    return false;
  }

  const response = await fetch(`https://api.telegram.org/bot${credentials.token}/sendMessage`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      chat_id: credentials.chatId,
      text: buildTelegramReminderMessage(reminder),
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Telegram send failed: ${response.status} ${details}`);
  }

  return true;
}

export async function sendTestTelegramMessage(input: TelegramMessageInput) {
  const credentials = getExplicitTelegramCredentials(input.chatId);
  if (!credentials) {
    throw new Error("Telegram credentials are incomplete. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID or provide a chat ID.");
  }

  const dueLabel = input.dueDate
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "full",
        timeStyle: "short",
      }).format(input.dueDate)
    : "Tes manual";

  const lines = [
    "Tes Telegram Yayasan",
    `Judul: ${input.title}`,
    `Jadwal: ${dueLabel}`,
    `Frekuensi: ${input.frequency ?? "Tidak diatur"}`,
    input.note ? `Catatan: ${input.note}` : null,
  ].filter(Boolean);

  const response = await fetch(`https://api.telegram.org/bot${credentials.token}/sendMessage`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      chat_id: credentials.chatId,
      text: lines.join("\n"),
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Telegram test send failed: ${response.status} ${details}`);
  }

  return {
    ok: true,
    chatId: credentials.chatId,
  };
}

export async function processDueReminders(now = new Date()): Promise<ReminderJobResult> {
  const dueReminders = await prisma.reminder.findMany({
    where: {
      deleted_at: null,
      status: { in: [...DUE_REMINDER_STATUSES] },
      due_date: { lte: now },
    },
    select: {
      id: true,
    },
  });

  if (dueReminders.length === 0) {
    return {
      scanned: 0,
      queued: 0,
      queuedIds: [],
      sent: 0,
      sentIds: [],
      failed: 0,
      failedIds: [],
      ranAt: now.toISOString(),
    };
  }

  await prisma.reminder.updateMany({
    where: {
      id: { in: dueReminders.map((reminder) => reminder.id) },
    },
    data: {
      status: "QUEUED",
    },
  });

  const queuedReminders = await prisma.reminder.findMany({
    where: {
      deleted_at: null,
      status: "QUEUED",
      channel: "Telegram",
    },
    select: {
      id: true,
      title: true,
      frequency: true,
      channel: true,
      due_date: true,
      note: true,
    },
  });

  const sentIds: string[] = [];
  const failedIds: string[] = [];

  for (const reminder of queuedReminders) {
    try {
      const sent = await sendTelegramReminder(reminder);
      if (!sent) {
        failedIds.push(reminder.id);
        continue;
      }

      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { status: "DONE" },
      });
      sentIds.push(reminder.id);
    } catch (error) {
      console.error(`Failed to deliver Telegram reminder ${reminder.id}:`, error);
      failedIds.push(reminder.id);
    }
  }

  return {
    scanned: dueReminders.length,
    queued: dueReminders.length,
    queuedIds: dueReminders.map((reminder) => reminder.id),
    sent: sentIds.length,
    sentIds,
    failed: failedIds.length,
    failedIds,
    ranAt: now.toISOString(),
  };
}

export function isAuthorizedCronRequest(
  authHeader: string | null,
  hostname?: string | null
) {
  const cronSecret = process.env.CRON_SECRET;
  const isLocalRequest =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";

  if (isLocalRequest && process.env.NODE_ENV !== "production") {
    return {
      ok: true,
    };
  }

  if (!cronSecret) {
    return {
      ok: false,
      reason: "CRON_SECRET is not configured.",
    };
  }

  if (authHeader === `Bearer ${cronSecret}`) {
    return {
      ok: true,
    };
  }

  return {
    ok: false,
    reason: "Invalid cron authorization header.",
  };
}
