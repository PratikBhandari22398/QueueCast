"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { maskStudentId } from "@/lib/utils";

interface MaskedStudentIdProps {
  studentIdNumber: string;
}

export function MaskedStudentId({ studentIdNumber }: MaskedStudentIdProps) {
  const [revealed, setRevealed] = React.useState(false);

  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono font-medium text-foreground">
        {revealed ? studentIdNumber : maskStudentId(studentIdNumber)}
      </span>
      <button
        type="button"
        onClick={() => setRevealed((prev) => !prev)}
        aria-pressed={revealed}
        aria-label={revealed ? "Hide full Student ID number" : "Reveal full Student ID number"}
        className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-surface-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
      >
        {revealed ? (
          <>
            <EyeOff className="h-3 w-3" aria-hidden="true" />
            Hide
          </>
        ) : (
          <>
            <Eye className="h-3 w-3" aria-hidden="true" />
            Reveal
          </>
        )}
      </button>
    </span>
  );
}
