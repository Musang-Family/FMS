import { loadEnvConfig } from "@next/env";
import cron from "node-cron";
import { processDueReminders } from "../lib/reminders";

loadEnvConfig(process.cwd());

const schedule = process.env.REMINDER_CRON_SCHEDULE || "*/15 * * * *";
let isRunning = false;

async function runReminderJob(trigger: "startup" | "cron") {
  if (isRunning) {
    console.warn(`[reminder-worker] Skipping ${trigger} run because a previous job is still active.`);
    return;
  }

  isRunning = true;
  const startedAt = new Date();
  console.info(
    `[reminder-worker] Starting ${trigger} reminder run at ${startedAt.toISOString()}.`
  );

  try {
    const result = await processDueReminders(startedAt);
    console.info(
      `[reminder-worker] Completed reminder run: scanned=${result.scanned} queued=${result.queued} sent=${result.sent} failed=${result.failed} ranAt=${result.ranAt}.`
    );
  } catch (error) {
    console.error("[reminder-worker] Reminder run failed.", error);
  } finally {
    isRunning = false;
  }
}

console.info(`[reminder-worker] Loaded schedule "${schedule}".`);

cron.schedule(schedule, () => {
  void runReminderJob("cron");
});

void runReminderJob("startup");

