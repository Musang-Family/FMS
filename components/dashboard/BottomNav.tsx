"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
  Calendar,
  Package,
  Wallet,
  LayoutDashboard,
  MoreHorizontal,
  BookOpen,
  Users,
  MapPin,
  Bell,
  CheckSquare,
  UserCog,
  LogOut,
  X,
} from "lucide-react";

// Primary tabs shown directly on the bottom bar.
const mobileItems = [
  { name: "Home", href: "/", icon: LayoutDashboard },
  { name: "Kegiatan", href: "/kegiatan", icon: Calendar },
  { name: "Stok", href: "/inventory", icon: Package },
  { name: "Duit", href: "/budgeting", icon: Wallet },
];

// The rest of the menu, revealed by tapping "Lainnya".
const moreItems = [
  { name: "Materi", href: "/materi", icon: BookOpen },
  { name: "Volunteers", href: "/volunteers", icon: Users },
  { name: "Location", href: "/location", icon: MapPin },
  { name: "Reminders", href: "/reminders", icon: Bell },
  { name: "Tasks", href: "/tasks", icon: CheckSquare },
];

const adminMoreItems = [
  { name: "User Management", href: "/users", icon: UserCog },
];

export default function BottomNav({ role, user }: { role?: string; user?: any }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  let allowedMobileItems = mobileItems;
  let allowedMoreItems = moreItems;

  if (role === "TEACHER") {
    allowedMobileItems = mobileItems.filter((i) =>
      ["Home", "Kegiatan"].includes(i.name)
    );
    allowedMoreItems = moreItems.filter((i) => ["Materi"].includes(i.name));
  } else if (role === "PENGURUS") {
    allowedMobileItems = mobileItems.filter((i) =>
      ["Home", "Kegiatan"].includes(i.name)
    );
    allowedMoreItems = moreItems.filter((i) =>
      ["Materi", "Volunteers", "Location"].includes(i.name)
    );
  } else if (role === "ADMIN") {
    allowedMoreItems = [...moreItems, ...adminMoreItems];
  }

  const items = allowedMoreItems;
  const isMoreActive = items.some((i) =>
    i.href === "/"
      ? pathname === "/"
      : pathname === i.href || pathname.startsWith(i.href + "/")
  );

  return (
    <div className="md:hidden">
      {/* "More" sheet */}
      {moreOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
            onClick={() => setMoreOpen(false)}
          />
          <div className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-2xl border-t border-slate-200 p-4 pb-6 shadow-2xl animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">{user?.name || "Menu Lainnya"}</h3>
                {role && <p className="text-[11px] text-slate-400 capitalize">{role.toLowerCase()}</p>}
              </div>
              <button
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {items.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors",
                      isActive
                        ? "border-blue-200 bg-blue-50 text-blue-600"
                        : "border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    )}
                  >
                    <item.icon className="w-5 h-5" />
                    <span className="text-[11px] font-medium leading-tight">
                      {item.name}
                    </span>
                  </Link>
                );
              })}
              <button
                onClick={() => {
                  setMoreOpen(false);
                  signOut({ callbackUrl: "/login" });
                }}
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-center text-red-500 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-5 h-5" />
                <span className="text-[11px] font-medium leading-tight">Keluar</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around items-center py-2 px-1 z-50">
        {allowedMobileItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex flex-col items-center space-y-1 px-2 py-1 rounded-lg",
                isActive ? "text-blue-600" : "text-slate-500"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{item.name}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setMoreOpen((v) => !v)}
          className={cn(
            "flex flex-col items-center space-y-1 px-2 py-1 rounded-lg",
            moreOpen || isMoreActive ? "text-blue-600" : "text-slate-500"
          )}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[10px] font-medium">Lainnya</span>
        </button>
      </div>
    </div>
  );
}
