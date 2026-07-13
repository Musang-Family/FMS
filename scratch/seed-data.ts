import { PrismaClient, VolunteerStatus, ActivityStatus, TaskStatus, ReminderStatus } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  try {
    console.log("Starting seeding process...");

    // 1. Seed or get a User
    let user = await prisma.user.findFirst();
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: "admin@scifun.org",
          name: "Firdaus",
          role: "ADMIN",
        },
      });
      console.log("Created user:", user.email);
    } else {
      console.log("Using existing user:", user.email);
    }

    // 2. Get existing locations and materials
    const locations = await prisma.location.findMany();
    const materials = await prisma.material.findMany();

    if (locations.length === 0 || materials.length === 0) {
      console.error("Please ensure you have locations and materials in your database first.");
      return;
    }

    const loc1 = locations[0];
    const loc2 = locations[1] || locations[0];
    const loc3 = locations[2] || locations[0];
    const loc4 = locations[3] || locations[0];

    const mat1 = materials[0];
    const mat2 = materials[1] || materials[0];

    // 3. Seed Volunteers
    const volunteerCount = await prisma.volunteer.count();
    if (volunteerCount === 0) {
      const now = new Date();
      const vols = [
        {
          name: "Alya Rahman",
          role: "Lead Mentor",
          status: VolunteerStatus.ACTIVE,
          last_active: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
          attendance: 96,
        },
        {
          name: "Nadia Putri",
          role: "Facilitator",
          status: VolunteerStatus.ON_LEAVE,
          last_active: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000), // 20 days ago
          attendance: 82,
        },
        {
          name: "Dimas Hadi",
          role: "Logistics",
          status: VolunteerStatus.INACTIVE,
          last_active: new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000), // 45 days ago (triggers > 30 days alert)
          attendance: 58,
        },
        {
          name: "Raka Wijaya",
          role: "Mentor",
          status: VolunteerStatus.ACTIVE,
          last_active: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
          attendance: 90,
        },
        {
          name: "Firdaus",
          role: "Lead Mentor",
          status: VolunteerStatus.ACTIVE,
          last_active: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
          attendance: 95,
        },
      ];

      for (const v of vols) {
        await prisma.volunteer.create({ data: v });
      }
      console.log("Seeded 5 volunteers.");
    } else {
      console.log("Volunteers table already populated.");
    }

    // 4. Seed Activities
    const activityCount = await prisma.activity.count();
    if (activityCount === 0) {
      const now = new Date();
      const activitiesData = [
        {
          title: "Weekend Robotics Basic",
          date: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000), // 2 days later
          status: ActivityStatus.SCHEDULED,
          location_id: loc1.id,
          material_id: mat1.id,
          notes: "Need projector and soldering kits.",
        },
        {
          title: "Science Club Elementary",
          date: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000), // 4 days later
          status: ActivityStatus.SCHEDULED,
          location_id: loc2.id,
          material_id: mat2.id,
          notes: "Bring 20 printed worksheets.",
        },
        {
          title: "Math Adventure Puzzle",
          date: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000), // 1 day later
          status: ActivityStatus.DRAFT,
          location_id: loc3.id,
          material_id: mat1.id,
          notes: "Confirm room booking with PIC.",
        },
        {
          title: "Fun Experiment Session",
          date: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
          status: ActivityStatus.DONE,
          location_id: loc4.id,
          material_id: mat2.id,
          notes: "Conducted successfully.",
        },
        {
          title: "Robotics Advanced Workshop",
          date: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 days later
          status: ActivityStatus.SCHEDULED,
          location_id: loc1.id,
          material_id: mat1.id,
          notes: "Ensure all sensor boards are charged.",
        },
        // We add a conflicting activity to test warning detection
        {
          title: "Robotics Extra Slot (Conflict Demo)",
          date: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000), // Same date as activity 1
          status: ActivityStatus.SCHEDULED,
          location_id: loc1.id, // Same location
          material_id: mat1.id, // Same material
          notes: "This should trigger a material conflict alert on the dashboard.",
        }
      ];

      for (const act of activitiesData) {
        const createdAct = await prisma.activity.create({ data: act });
        
        // Link some volunteers
        const randomVols = await prisma.volunteer.findMany({ take: 2 });
        for (const rv of randomVols) {
          await prisma.activityVolunteer.create({
            data: {
              activity_id: createdAct.id,
              volunteer_id: rv.id,
            }
          });
        }
      }
      console.log("Seeded 6 activities with volunteer associations.");
    } else {
      console.log("Activities table already populated.");
    }

    // 5. Seed Tasks
    const taskCount = await prisma.task.count();
    if (taskCount === 0) {
      const now = new Date();
      const tasksData = [
        {
          title: "Confirm venue booking for Rusunawa",
          owner_id: user.id,
          status: TaskStatus.TODO,
          due_date: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000),
          carry_over: false,
          week: "2026-W24",
        },
        {
          title: "Prepare Robotics worksheet packs",
          owner_id: user.id,
          status: TaskStatus.IN_PROGRESS,
          due_date: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
          carry_over: false,
          week: "2026-W24",
        },
        {
          title: "Reconcile transport receipts from last week",
          owner_id: user.id,
          status: TaskStatus.TODO,
          due_date: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
          carry_over: true,
          week: "2026-W23",
        },
        {
          title: "Publish weekly highlights newsletter",
          owner_id: user.id,
          status: TaskStatus.DONE,
          due_date: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
          carry_over: false,
          week: "2026-W24",
        },
      ];

      for (const t of tasksData) {
        await prisma.task.create({ data: t });
      }
      console.log("Seeded 4 tasks.");
    } else {
      console.log("Tasks table already populated.");
    }

    // 6. Seed Reminders
    const reminderCount = await prisma.reminder.count();
    if (reminderCount === 0) {
      const now = new Date();
      const remindersData = [
        {
          title: "Volunteer follow-up schedule",
          frequency: "Weekly",
          channel: "In-app",
          due_date: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
          status: ReminderStatus.OPEN,
          note: "Reach out to inactive volunteers before Thursday.",
        },
        {
          title: "Upload weekly report to Google Drive",
          frequency: "One-time",
          channel: "Telegram",
          due_date: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
          status: ReminderStatus.QUEUED,
          note: "Send PDF link to group chat after admin review.",
        },
        {
          title: "Check robotics stock levels",
          frequency: "Monthly",
          channel: "In-app",
          due_date: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
          status: ReminderStatus.DONE,
          note: "Review low stock alert items in container 2.",
        },
      ];

      for (const rem of remindersData) {
        await prisma.reminder.create({ data: rem });
      }
      console.log("Seeded 3 reminders.");
    } else {
      console.log("Reminders table already populated.");
    }

    console.log("Seeding process completed successfully!");
  } catch (err) {
    console.error("Error seeding database:", err);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
