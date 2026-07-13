"use server";

import { activitySchema, type ActivityFormValues } from "@/lib/validators/activity";
import prisma from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function createActivity(data: ActivityFormValues) {
  // Validate input
  const validated = activitySchema.safeParse(data);
  if (!validated.success) {
    return { error: "Data tidak valid" };
  }

  try {
    // Check for conflicts (Requirement 2: @@unique([materialId, locationId, date]))
    const existing = await prisma.activity.findFirst({
      where: {
        material_id: data.materialId,
        location_id: data.locationId,
        date: data.date,
      },
    });

    if (existing) {
      return { error: "Konflik: Materi ini sudah digunakan di lokasi yang sama pada waktu tersebut." };
    }

    const activity = await prisma.activity.create({
      data: {
        title: data.title,
        date: data.date,
        material_id: data.materialId,
        location_id: data.locationId,
        activity_volunteer: {
          create: data.volunteerIds.map((vId) => ({
            volunteer_id: vId,
          })),
        },
        notes: data.notes,
      },
    });

    revalidatePath("/kegiatan");
    return { success: true, data: activity };
  } catch (error) {
    console.error("Failed to create activity:", error);
    return { error: "Gagal membuat kegiatan" };
  }
}
