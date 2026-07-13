import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const week = searchParams.get("week");

    // If a specific week is requested, we could filter at db level,
    // but fetching all active tasks with owner details is preferred 
    // to allow client-side carry-over calculations and statistics.
    const whereClause: any = {
      deleted_at: null,
    };

    if (week) {
      // Optional: keep it flexible. If week is passed, filter by it,
      // but let's allow fetching all if week is not passed.
      whereClause.week = week;
    }

    const tasks = await prisma.task.findMany({
      where: whereClause,
      include: {
        owner: true,
      },
      orderBy: [
        { due_date: "asc" },
        { created_at: "desc" },
      ],
    });

    return NextResponse.json(tasks);
  } catch (error: any) {
    console.error("Error fetching tasks:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, owner_id, week, status, due_date, carry_over } = body;

    if (!title) {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 }
      );
    }
    if (!owner_id) {
      return NextResponse.json(
        { error: "Owner is required" },
        { status: 400 }
      );
    }

    const task = await prisma.task.create({
      data: {
        title,
        owner_id,
        week: week || null,
        status: status || "TODO",
        due_date: due_date ? new Date(due_date) : null,
        carry_over: carry_over === true || carry_over === "true",
      },
      include: {
        owner: true,
      },
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error: any) {
    console.error("Error creating task:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
