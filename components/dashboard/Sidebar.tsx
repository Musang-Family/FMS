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
const adminItems = [
  { name: "User Management", href: "/users", icon: UserCog },
];

export default function Sidebar({ role }: { role?: string }) {
  const pathname = usePathname();
  const items = role === "ADMIN" ? [...menuItems, ...adminItems] : menuItems;

  return (
    <>
      <div className="brand">
        <div className="brand-badge">
          <img src="/logo-mark-white.png" alt="FMS" width={30} height={32} />
        </div>
        <div>
          <h1>SciFun FMS</h1>
          <p className="nav-note text-xs">Foundation Management</p>
        </div>
      </div>

      <nav>
        {items.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn("nav-link", isActive && "active")}
            >
              <div className="nav-icon">
                <item.icon size={18} />
              </div>
              <span className="font-medium text-sm">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer mt-auto">
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center space-x-3 text-slate-500 hover:text-bad transition-colors w-full px-3 py-2"
        >
          <LogOut size={18} />
          <span className="font-medium text-sm">Keluar</span>
        </button>
      </div>
    </>
  );
}
