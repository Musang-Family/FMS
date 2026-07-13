"use client";

import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface BadgeProps {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "outline" | "success" | "warning" | "danger" | "info";
  className?: string;
  size?: "xs" | "sm" | "md";
}

export default function Badge({ 
  children, 
  variant = "primary", 
  className,
  size = "xs" 
}: BadgeProps) {
  const sizes = {
    xs: "text-[10px] px-1.5 py-0.5",
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-2.5 py-1",
  };
  const variants = {
    primary: "bg-blue-50 text-blue-600 border-blue-100",
    secondary: "bg-slate-50 text-slate-600 border-slate-100",
    outline: "bg-transparent text-slate-600 border-slate-200",
    success: "bg-emerald-50 text-emerald-600 border-emerald-100",
    warning: "bg-amber-50 text-amber-600 border-amber-100",
    danger: "bg-rose-50 text-rose-600 border-rose-100",
    info: "bg-cyan-50 text-cyan-600 border-cyan-100",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-semibold border",
        sizes[size],
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
