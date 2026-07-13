import { z } from "zod";

export const activitySchema = z.object({
  title: z.string().min(3, "Judul minimal 3 karakter"),
  date: z.date(),
  materialId: z.string().cuid(),
  locationId: z.string().cuid(),
  volunteerIds: z.array(z.string().cuid()).min(1, "Pilih minimal 1 volunteer"),
  notes: z.string().optional(),
});

export type ActivityFormValues = z.infer<typeof activitySchema>;
