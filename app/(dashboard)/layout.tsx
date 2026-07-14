import Sidebar from "@/components/dashboard/Sidebar";
import BottomNav from "@/components/dashboard/BottomNav";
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
  const role = session?.user?.role;

  return (
    <div className="shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar hidden md:block">
        <Sidebar role={role} />
      </aside>

      {/* Main Content */}
      <main className="main pb-20 md:pb-0">
        <div className="content">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <BottomNav role={role} />
    </div>
  );
}
