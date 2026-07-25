import DashboardShell from "@/components/dashboard/DashboardShell";
import { auth } from "@/lib/auth";

// Wraps all authenticated app pages with the shell. The proxy (middleware)
// already guarantees a logged-in user here; we read the session only to decide
// which menu items to show (e.g. User Management for admins).
export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const user = session?.user;
  const role = user?.role as string | undefined;

  return (
    <DashboardShell role={role} user={user}>
      {children}
    </DashboardShell>
  );
}
