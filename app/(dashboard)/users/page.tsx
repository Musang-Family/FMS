import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import UserManagement from "./UserManagement";

// Admin-only page. The proxy guarantees a logged-in user; here we additionally
// require the ADMIN role and bounce everyone else to the dashboard.
export default async function UsersPage() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    redirect("/");
  }

  return <UserManagement currentUserId={session.user.id} />;
}
