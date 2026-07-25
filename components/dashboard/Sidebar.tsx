"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
  Calendar,
  BookOpen,
  Users,
  Package,
  Wallet,
  Bell,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  MapPin,
  UserCog,
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Kegiatan", href: "/kegiatan", icon: Calendar },
  { name: "Materi", href: "/materi", icon: BookOpen },
  { name: "Volunteers", href: "/volunteers", icon: Users },
  { name: "Location", href: "/location", icon: MapPin },
  { name: "Inventory", href: "/inventory", icon: Package },
  { name: "Budgeting", href: "/budgeting", icon: Wallet },
  { name: "Reminders", href: "/reminders", icon: Bell },
  { name: "Tasks", href: "/tasks", icon: CheckSquare },
];

// Admin-only menu items.
const adminItems = [{ name: "User Management", href: "/users", icon: UserCog }];

export default function Sidebar({
  role,
  user,
  isCollapsed = false,
}: {
  role?: string;
  user?: any;
  isCollapsed?: boolean;
}) {
  const pathname = usePathname();
  let items = menuItems;

  if (role === "TEACHER") {
    items = menuItems.filter((item) =>
      ["Dashboard", "Kegiatan", "Materi"].includes(item.name),
    );
  } else if (role === "PENGURUS") {
    items = menuItems.filter((item) =>
      ["Dashboard", "Kegiatan", "Materi", "Volunteers", "Location"].includes(
        item.name,
      ),
    );
  } else if (role === "ADMIN") {
    items = [...menuItems, ...adminItems];
  }

  return (
    <>
      {isCollapsed ? (
        <div className="flex flex-col items-center brand mb-6">
          <div className="brand-badge">
            <img src="/logo-mark-white.png" alt="FMS" width={30} height={32} />
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 brand">
          <div className="brand-badge">
            <img src="/logo-mark-white.png" alt="FMS" width={30} height={32} />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-tight leading-none text-slate-800">SciFun FMS</h1>
            <p className="nav-note text-[10px] text-slate-400 mt-1">Foundation Management</p>
          </div>
        </div>
      )}

      <nav className="flex-1">
        {items.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn("nav-link", isActive && "active")}
              title={isCollapsed ? item.name : undefined}
            >
              <div className="nav-icon">
                <item.icon size={18} />
              </div>
              {!isCollapsed && <span className="font-medium text-sm">{item.name}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer mt-4 border-t border-slate-100 flex flex-col gap-2 z-10 bg-slate-50/95 backdrop-blur-sm shadow-[0_-10px_20px_rgba(248,250,252,1)]">
        {user && !isCollapsed && (
          <div className="px-3 py-2 text-sm text-slate-600">
            <div className="font-semibold text-slate-800 truncate max-w-[180px]">{user.name}</div>
            <div className="text-xs text-slate-400 capitalize">
              {role?.toLowerCase()}
            </div>
          </div>
        )}
        {user && isCollapsed && (
          <div className="text-[10px] text-slate-500 font-semibold truncate max-w-full text-center px-1" title={user.name}>
            {user.name.split(" ")[0]}
          </div>
        )}
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className={cn(
            "flex items-center space-x-3 text-slate-500 hover:text-bad transition-colors w-full px-3 py-2",
            isCollapsed && "justify-center px-0 space-x-0"
          )}
          title={isCollapsed ? "Keluar" : undefined}
        >
          <LogOut size={18} />
          {!isCollapsed && <span className="font-medium text-sm">Keluar</span>}
        </button>
      </div>
    </>
  );
}
