// Idempotent initial-admin bootstrap, run on web startup (after migrations).
// Creates an ADMIN user from ADMIN_USERNAME / ADMIN_PASSWORD if no admin exists
// yet. Safe to run every boot: it does nothing once an admin is present.
import prisma from "../lib/db";
import { hashPassword } from "../lib/password";

async function main() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    console.log(
      "[ensure-admin] ADMIN_USERNAME/ADMIN_PASSWORD not set; skipping."
    );
    return;
  }

  const existingAdmin = await prisma.user.findFirst({
    where: { role: "ADMIN", deleted_at: null },
  });
  if (existingAdmin) {
    console.log("[ensure-admin] An admin already exists; skipping.");
    return;
  }

  const existing = await prisma.user.findFirst({ where: { username } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: "ADMIN", password: hashPassword(password), deleted_at: null },
    });
    console.log(`[ensure-admin] Promoted existing user '${username}' to ADMIN.`);
  } else {
    await prisma.user.create({
      data: {
        username,
        password: hashPassword(password),
        role: "ADMIN",
        name: "Administrator",
      },
    });
    console.log(`[ensure-admin] Created admin user '${username}'.`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    // Don't block app startup if seeding fails; just log it.
    console.error("[ensure-admin] failed:", e);
    process.exit(0);
  });
