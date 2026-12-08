import * as React from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "accent" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-foreground text-surface border-2 border-foreground shadow-box-sm hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-box active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  secondary:
    "bg-background text-foreground border-2 border-foreground shadow-box-sm hover:bg-surface-muted hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-box active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  accent:
    "bg-lavender text-lavender-foreground border-2 border-foreground shadow-box-sm hover:bg-[#D4C8FE] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-box active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  outline:
    "bg-surface text-foreground border-2 border-foreground shadow-box-sm hover:bg-surface-muted active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  ghost:
    "bg-transparent text-foreground border-2 border-transparent hover:border-foreground hover:bg-surface-muted",
  danger:
    "bg-danger text-danger-foreground border-2 border-foreground shadow-box-sm hover:opacity-95 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm rounded-lg",
  md: "h-10 px-4 text-sm rounded-xl",
  lg: "h-12 px-6 text-base rounded-xl",
};

export function getButtonClassName(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string
): string {
  return cn(
    "inline-flex items-center justify-center gap-2 font-semibold transition-[transform,box-shadow,background-color,color,border-color] duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none motion-reduce:transform-none",
    variantClasses[variant],
    sizeClasses[size],
    className
  );
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={getButtonClassName(variant, size, className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
