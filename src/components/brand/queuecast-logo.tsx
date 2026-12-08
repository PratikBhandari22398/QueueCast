import * as React from "react";
import { cn } from "@/lib/utils";

export interface QueueCastLogoProps {
  size?: "sm" | "md";
  showWordmark?: boolean;
  className?: string;
}

/**
 * Handcrafted QueueCast ticket-flow brand mark depicting ordered queue tracks
 * advancing cleanly toward an active service point.
 */
export function QueueCastLogo({ size = "md", showWordmark = true, className }: QueueCastLogoProps) {
  const boxSize = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  const svgSize = size === "sm" ? "h-[18px] w-[18px]" : "h-5 w-5";
  const wordmarkSize = size === "sm" ? "text-base" : "text-[18px]";

  return (
    <span className={cn("inline-flex select-none items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center border-2 border-foreground bg-lavender text-foreground shadow-box-sm",
          boxSize
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={svgSize}>
          {/* Advancing queue lines stepping forward to an active turn beacon */}
          <rect x="3" y="4.5" width="11" height="3.2" rx="1.6" fill="currentColor" />
          <circle
            cx="18.5"
            cy="6.1"
            r="2.3"
            fill="hsl(var(--primary))"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect x="3" y="10.4" width="14.5" height="3.2" rx="1.6" fill="currentColor" />
          <rect x="3" y="16.3" width="9" height="3.2" rx="1.6" fill="currentColor" opacity="0.7" />
          <path
            d="M15.5 17.9H20M18 15.7L20.3 17.9L18 20.1"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {showWordmark ? (
        <span
          className={cn(
            "font-extrabold leading-none tracking-[-0.03em] text-foreground",
            wordmarkSize
          )}
        >
          QueueCast
        </span>
      ) : null}
    </span>
  );
}
