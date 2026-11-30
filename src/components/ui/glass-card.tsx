import React from "react";
import { cn } from "@/lib/utils";

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "glass" | "solid" | "strong";
  selected?: boolean;
  hoverable?: boolean;
}

export function GlassCard({
  variant = "solid",
  selected = false,
  hoverable = false,
  className,
  children,
  ...props
}: GlassCardProps) {
  const baseClass =
    variant === "glass"
      ? "glass"
      : variant === "strong"
      ? "surface-strong"
      : "surface-solid";

  return (
    <div
      className={cn(
        baseClass,
        "p-5 sm:p-6 transition-all duration-150",
        hoverable && "hover:-translate-y-0.5 hover:border-[#FFCD75]/40",
        selected && "ring-2 ring-[#FFCD75] border-[#FFCD75]/60",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
