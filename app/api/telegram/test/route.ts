import { NextRequest, NextResponse } from "next/server";
import { sendTestTelegramMessage } from "@/lib/reminders";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const title = typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : "Tes Pengingat";
    const note = typeof body.note === "string" ? body.note.trim() : "";
    const frequency = typeof body.frequency === "string" ? body.frequency : null;
    const chatId = typeof body.chat_id === "string" ? body.chat_id : null;
    const dueDate = typeof body.due_date === "string" && body.due_date
      ? new Date(body.due_date)
      : null;

    const result = await sendTestTelegramMessage({
      title,
      note,
      frequency,
      chatId,
      dueDate: dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null,
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error sending Telegram test message:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: message },
      { status: 500 }
    );
  }
}
