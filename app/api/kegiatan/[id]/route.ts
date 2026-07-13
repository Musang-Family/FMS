import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/db";

type ActivityStatus = "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "DONE" | "CANCELLED";

function normalizeWorkflowStatus(status: ActivityStatus) {
  return status === "IN_PROGRESS" ? "SCHEDULED" : status;
}

function getEffectiveActivityStatus(status: ActivityStatus, date: Date) {
  if (status === "DONE" || status === "CANCELLED" || status === "DRAFT") {
    return status;
  }

  return date <= new Date() ? "IN_PROGRESS" : "SCHEDULED";
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const activity = await prisma.activity.findUnique({
      where: { id },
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

    if (!activity || activity.deleted_at !== null) {
      return NextResponse.json(
        { error: "Activity not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(activity);
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : "Unknown error";
    console.error("Error fetching activity:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details },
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
    const {
      title,
      date,
      status,
      location_id,
      material_id,
      notes,
      volunteer_ids,
    } = body;

    const existingActivity = await prisma.activity.findUnique({
      where: { id },
      select: {
        id: true,
        date: true,
        status: true,
      },
    });

    if (!existingActivity) {
      return NextResponse.json(
        { error: "Activity not found" },
        { status: 404 }
      );
    }

    const nextDate = date !== undefined ? new Date(date) : existingActivity.date;
    const nextStatus = status !== undefined
      ? normalizeWorkflowStatus(status)
      : normalizeWorkflowStatus(existingActivity.status as ActivityStatus);

    const currentEffectiveStatus = getEffectiveActivityStatus(existingActivity.status as ActivityStatus, existingActivity.date);
    const allowedTransitions: Record<ActivityStatus, ActivityStatus[]> = {
      DRAFT: ["DRAFT", "SCHEDULED", "CANCELLED"],
      SCHEDULED: ["SCHEDULED", "CANCELLED"],
      IN_PROGRESS: ["SCHEDULED", "DONE", "CANCELLED"],
      DONE: ["DONE"],
      CANCELLED: ["CANCELLED"],
    };

    if (!allowedTransitions[currentEffectiveStatus].includes(nextStatus)) {
      return NextResponse.json(
        { error: "Perubahan status tidak sesuai workflow kegiatan." },
        { status: 400 }
      );
    }

    if (nextStatus === "DONE" && nextDate > new Date()) {
      return NextResponse.json(
        { error: "Kegiatan hanya bisa ditandai selesai setelah waktu kegiatan dimulai." },
        { status: 400 }
      );
    }

    if (Array.isArray(volunteer_ids) && volunteer_ids.length > 0 && nextStatus !== "DONE") {
      return NextResponse.json(
        { error: "Volunteer hanya bisa ditugaskan setelah kegiatan berstatus Selesai." },
        { status: 400 }
      );
    }

    const updateData: Prisma.ActivityUncheckedUpdateInput = {};
    if (title !== undefined) updateData.title = title;
    if (date !== undefined) updateData.date = new Date(date);
    if (status !== undefined) updateData.status = nextStatus;
    if (location_id !== undefined) updateData.location_id = location_id;
    if (material_id !== undefined) updateData.material_id = material_id;
    if (notes !== undefined) updateData.notes = notes;

    await prisma.activity.update({
      where: { id },
      data: updateData,
    });

    if (volunteer_ids !== undefined) {
      // Delete existing activity volunteers
      await prisma.activityVolunteer.deleteMany({
        where: { activity_id: id },
      });

      // Create new activity volunteers
      if (Array.isArray(volunteer_ids) && volunteer_ids.length > 0) {
        await prisma.activityVolunteer.createMany({
          data: volunteer_ids.map((vId: string) => ({
            activity_id: id,
            volunteer_id: vId,
          })),
        });
      }
    }

    // Return the updated activity with relations
    const updatedActivity = await prisma.activity.findUnique({
      where: { id },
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

    return NextResponse.json(updatedActivity);
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : "Unknown error";
    console.error("Error updating activity:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details },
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

    const activity = await prisma.activity.findUnique({
      where: { id },
    });

    if (!activity) {
      return NextResponse.json(
        { error: "Activity not found" },
        { status: 404 }
      );
    }

    // Soft delete
    await prisma.activity.update({
      where: { id },
      data: {
        deleted_at: new Date(),
      },
    });

    return NextResponse.json({ message: "Activity deleted successfully" });
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : "Unknown error";
    console.error("Error deleting activity:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details },
      { status: 500 }
    );
  }
}
