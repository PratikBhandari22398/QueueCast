import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  "default" | "primary" | "lavender" | "success" | "warning" | "danger" | "outline";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeVariants: Record<BadgeVariant, string> = {
  default: "bg-surface-muted text-foreground border-2 border-foreground",
  primary: "bg-lavender text-lavender-foreground border-2 border-foreground",
  lavender: "bg-lavender text-lavender-foreground border-2 border-foreground",
  success: "bg-[#CCFBF1] text-[#0F5132] border-2 border-foreground",
  warning: "bg-[#FEF3C7] text-[#78350F] border-2 border-foreground",
  danger: "bg-[#FFE4E6] text-[#881337] border-2 border-foreground",
  outline: "bg-surface text-foreground border-2 border-foreground",
};

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-bold tracking-wide",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
