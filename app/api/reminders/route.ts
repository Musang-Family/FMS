import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET() {
  try {
    const reminders = await prisma.reminder.findMany({
      where: {
        deleted_at: null,
      },
      orderBy: [
        { due_date: "asc" },
        { created_at: "desc" },
      ],
    });

    return NextResponse.json(reminders);
  } catch (error: any) {
    console.error("Error fetching reminders:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, frequency, channel, due_date, status, note } = body;

    if (!title) {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 }
      );
    }

    const reminder = await prisma.reminder.create({
      data: {
        title,
        frequency: frequency || null,
        channel: channel || null,
        due_date: due_date ? new Date(due_date) : null,
        status: status || "OPEN",
        note: note || null,
      },
    });

    return NextResponse.json(reminder, { status: 201 });
  } catch (error: any) {
    console.error("Error creating reminder:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
