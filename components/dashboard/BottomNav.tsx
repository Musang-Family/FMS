"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Calendar,
  Package,
  Wallet,
  LayoutDashboard,
  MoreHorizontal
} from "lucide-react";

const mobileItems = [
  { name: "Home", href: "/", icon: LayoutDashboard },
  { name: "Kegiatan", href: "/kegiatan", icon: Calendar },
  { name: "Stok", href: "/inventory", icon: Package },
  { name: "Duit", href: "/budgeting", icon: Wallet },
  { name: "Lainnya", href: "/tasks", icon: MoreHorizontal },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around items-center py-2 px-1 z-50">
      {mobileItems.map((item) => {
        const isActive = pathname === item.href;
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
    </div>
  );
}
