"use server";

import prisma from "@/lib/db";
import { VolunteerStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";

interface ImportRecord {
  name: string;
  role?: string;
  status?: string;
  attendance?: number;
  lastActive?: string; // YYYY-MM-DD format
  action: "CREATE" | "UPDATE" | "SKIP";
}

/**
 * Checks which of the given names already exist in the database.
 * Returns a list of names that are already present.
 */
export async function checkDuplicateVolunteers(names: string[]) {
  try {
    const uniqueNames = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
    if (uniqueNames.length === 0) return [];

    const existing = await prisma.volunteer.findMany({
      where: {
        name: { in: uniqueNames },
        deleted_at: null,
      },
      select: {
        name: true,
      },
    });

    return existing.map((v) => v.name);
  } catch (error) {
    console.error("Failed to check duplicate volunteers:", error);
    throw new Error("Gagal memeriksa duplikasi data.");
  }
}

/**
 * Bulk imports volunteers into the database.
 * Handles CREATE, UPDATE, and SKIP actions per record.
 */
export async function importVolunteers(records: ImportRecord[]) {
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  try {
    for (const record of records) {
      const name = record.name.trim();
      if (!name) {
        errors.push("Nama tidak boleh kosong.");
        continue;
      }

      if (record.action === "SKIP") {
        skippedCount++;
        continue;
      }

      // Parse status to enum
      let statusEnum: VolunteerStatus = VolunteerStatus.ACTIVE;
      if (record.status) {
        const uppercaseStatus = record.status.toUpperCase().replace(/\s+/g, "_");
        if (Object.values(VolunteerStatus).includes(uppercaseStatus as VolunteerStatus)) {
          statusEnum = uppercaseStatus as VolunteerStatus;
        }
      }

      // Parse date
      let parsedDate: Date | null = null;
      if (record.lastActive) {
        const d = new Date(record.lastActive);
        if (!isNaN(d.getTime())) {
          parsedDate = d;
        }
      }

      const attendanceValue = typeof record.attendance === "number" 
        ? Math.min(100, Math.max(0, record.attendance)) 
        : null;

      if (record.action === "UPDATE") {
        // Find existing volunteer by name
        const existing = await prisma.volunteer.findFirst({
          where: { name, deleted_at: null },
          select: { id: true },
        });

        if (existing) {
          await prisma.volunteer.update({
            where: { id: existing.id },
            data: {
              role: record.role || null,
              status: statusEnum,
              attendance: attendanceValue,
              last_active: parsedDate,
            },
          });
          updatedCount++;
        } else {
          // Fallback to CREATE if not found
          await prisma.volunteer.create({
            data: {
              name,
              role: record.role || null,
              status: statusEnum,
              attendance: attendanceValue,
              last_active: parsedDate,
            },
          });
          createdCount++;
        }
      } else {
        // CREATE action
        await prisma.volunteer.create({
          data: {
            name,
            role: record.role || null,
            status: statusEnum,
            attendance: attendanceValue,
            last_active: parsedDate,
          },
        });
        createdCount++;
      }
    }

    revalidatePath("/volunteers");

    return {
      success: true,
      createdCount,
      updatedCount,
      skippedCount,
      errors,
    };
  } catch (error: any) {
    console.error("Failed to import volunteers:", error);
    return {
      success: false,
      createdCount,
      updatedCount,
      skippedCount,
      errors: [...errors, error.message || "Gagal melakukan migrasi data."],
    };
  }
}
