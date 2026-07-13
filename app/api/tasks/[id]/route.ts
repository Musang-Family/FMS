import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        owner: true,
      },
    });

    if (!task || task.deleted_at) {
      return NextResponse.json(
        { error: "Task not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(task);
  } catch (error: any) {
    console.error("Error fetching task:", error);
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
    const { title, owner_id, week, status, due_date, carry_over } = body;

    // Build update payload
    const data: any = {};
    if (title !== undefined) data.title = title;
    if (owner_id !== undefined) data.owner_id = owner_id;
    if (week !== undefined) data.week = week || null;
    if (status !== undefined) data.status = status;
    if (due_date !== undefined) data.due_date = due_date ? new Date(due_date) : null;
    if (carry_over !== undefined) data.carry_over = carry_over === true || carry_over === "true";

    const task = await prisma.task.update({
      where: { id },
      data,
      include: {
        owner: true,
      },
    });

    return NextResponse.json(task);
  } catch (error: any) {
    console.error("Error updating task:", error);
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

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      return NextResponse.json(
        { error: "Task not found" },
        { status: 404 }
      );
    }

    // Soft delete
    await prisma.task.update({
      where: { id },
      data: { deleted_at: new Date() },
    });

    return NextResponse.json({ message: "Task deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting task:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
