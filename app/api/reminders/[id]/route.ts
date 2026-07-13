import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const reminder = await prisma.reminder.findUnique({
      where: { id },
    });

    if (!reminder) {
      return NextResponse.json(
        { error: "Reminder not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(reminder);
  } catch (error: any) {
    console.error("Error fetching reminder:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { title, frequency, channel, due_date, status, note } = body;

    // Build update payload
    const data: any = {};
    if (title !== undefined) data.title = title;
    if (frequency !== undefined) data.frequency = frequency || null;
    if (channel !== undefined) data.channel = channel || null;
    if (due_date !== undefined) data.due_date = due_date ? new Date(due_date) : null;
    if (status !== undefined) data.status = status;
    if (note !== undefined) data.note = note || null;

    const reminder = await prisma.reminder.update({
      where: { id },
      data,
    });

    return NextResponse.json(reminder);
  } catch (error: any) {
    console.error("Error updating reminder:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Check if reminder exists
    const reminder = await prisma.reminder.findUnique({
      where: { id },
    });

    if (!reminder) {
      return NextResponse.json(
        { error: "Reminder not found" },
        { status: 404 }
      );
    }

    // Soft delete
    await prisma.reminder.update({
      where: { id },
      data: { deleted_at: new Date() },
    });

    return NextResponse.json({ message: "Reminder deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting reminder:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
