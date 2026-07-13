import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

type ActivityStatus = "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "DONE" | "CANCELLED";

function normalizeWorkflowStatus(status?: ActivityStatus, date?: string | Date) {
  const normalizedStatus = status === "IN_PROGRESS" ? "SCHEDULED" : (status ?? "DRAFT");

  if (normalizedStatus === "DONE" && date) {
    const sessionDate = new Date(date);
    if (sessionDate > new Date()) {
      return { error: "Kegiatan hanya bisa ditandai selesai setelah waktu kegiatan dimulai." };
    }
  }

  return { status: normalizedStatus };
}

export async function GET() {
  try {
    const activities = await prisma.activity.findMany({
      where: {
        deleted_at: null,
      },
      include: {
        location: {
          select: {
            id: true,
            name: true,
          },
        },
        material: {
          select: {
            id: true,
            name: true,
          },
        },
        activity_volunteer: {
          include: {
            volunteer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        date: "asc",
      },
    });

    return NextResponse.json(activities);
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : "Unknown error";
    console.error("Error fetching activities:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      title,
      date,
      status,
      location_id,
      material_id,
      notes,
      volunteer_ids,
    } = body;

    if (!title || !date || !location_id || !material_id) {
      return NextResponse.json(
        { error: "Title, date, location, and material are required" },
        { status: 400 }
      );
    }

    const normalized = normalizeWorkflowStatus(status, date);
    if ("error" in normalized) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }

    if (Array.isArray(volunteer_ids) && volunteer_ids.length > 0 && normalized.status !== "DONE") {
      return NextResponse.json(
        { error: "Volunteer hanya bisa ditugaskan setelah kegiatan berstatus Selesai." },
        { status: 400 }
      );
    }

    const activity = await prisma.activity.create({
      data: {
        title,
        date: new Date(date),
        status: normalized.status,
        location_id,
        material_id,
        notes,
        activity_volunteer: {
          create: volunteer_ids && Array.isArray(volunteer_ids)
            ? volunteer_ids.map((vId: string) => ({
                volunteer_id: vId,
              }))
            : [],
        },
      },
      include: {
        location: {
          select: {
            id: true,
            name: true,
          },
        },
        material: {
          select: {
            id: true,
            name: true,
          },
        },
        activity_volunteer: {
          include: {
            volunteer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(activity, { status: 201 });
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : "Unknown error";
    console.error("Error creating activity:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details },
      { status: 500 }
    );
  }
}
