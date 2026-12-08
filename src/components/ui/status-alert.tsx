import * as React from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatusAlertProps {
  variant: "error" | "success" | "info";
  message: string | null | undefined;
  className?: string;
}

const VARIANT_CLASSES: Record<StatusAlertProps["variant"], string> = {
  error: "border-danger/40 bg-danger/10 text-danger",
  success: "border-success/40 bg-success/10 text-success",
  info: "border-primary/40 bg-primary/10 text-primary",
};

/**
 * Accessible alert banner rendering feedback with icon + semantic ARIA live semantics.
 */
export function StatusAlert({ variant, message, className }: StatusAlertProps) {
  if (!message) {
    return null;
  }

  const isError = variant === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border-2 p-3 text-sm",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
