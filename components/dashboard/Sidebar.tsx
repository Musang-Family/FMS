"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <>
      <div className="brand">
        <div className="brand-badge">SF</div>
        <div>
          <h1>SciFun FMS</h1>
          <p className="nav-note text-xs">Foundation Management</p>
        </div>
      </div>

      <nav>
        {menuItems.map((item) => {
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
        <button className="flex items-center space-x-3 text-slate-500 hover:text-bad transition-colors w-full px-3 py-2">
          <LogOut size={18} />
          <span className="font-medium text-sm">Keluar</span>
        </button>
      </div>
    </>
  );
}
