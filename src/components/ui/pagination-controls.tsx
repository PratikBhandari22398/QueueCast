"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

export interface PaginationControlsProps {
  page: number;
  totalPages: number;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
  ariaLabel?: string;
}

/**
 * Shared accessible pagination bar used across student history, notifications, and admin tables.
 */
export function PaginationControls({
  page,
  totalPages,
  loading = false,
  onPageChange,
  ariaLabel = "Pagination",
}: PaginationControlsProps) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm"
    >
      <span className="text-muted-foreground">
        Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
