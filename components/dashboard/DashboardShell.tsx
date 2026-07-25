"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import BottomNav from "./BottomNav";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface DashboardShellProps {
  children: React.ReactNode;
  role?: string;
  user?: any;
}

export default function DashboardShell({
  children,
  role,
  user,
}: DashboardShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("sidebar-collapsed");
    if (stored === "true") {
      setTimeout(() => {
        setIsCollapsed(true);
      }, 0);
    }
  }, []);

  const handleToggle = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar-collapsed", String(next));
      return next;
    });
  };

  return (
    <div className={cn("shell", isCollapsed && "collapsed")}>
      {/* Desktop Sidebar Spacer Container */}
      <aside
        className={cn(
          "hidden md:block relative transition-all duration-200",
          isCollapsed ? "w-20" : "w-[280px]"
        )}
      >
        {/* Fixed Sidebar Container */}
        <div
          className={cn(
            "fixed top-0 left-0 h-screen z-30 transition-all duration-200",
            isCollapsed ? "w-20" : "w-[280px]"
          )}
        >
          <div className={cn("sidebar h-full", isCollapsed && "collapsed")}>
            <Sidebar
              role={role}
              user={user}
              isCollapsed={isCollapsed}
            />
          </div>

          {/* Floating Border Toggle Button */}
          <button
            onClick={handleToggle}
            className="absolute top-8 right-0 translate-x-1/2 z-50 w-7 h-7 bg-white border border-slate-200/80 rounded-full shadow-sm hover:shadow-md hover:bg-slate-50 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-all hover:scale-105 active:scale-95 cursor-pointer"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main pb-20 md:pb-0">
        <div className="content">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <BottomNav role={role} user={user} />
    </div>
  );
}
