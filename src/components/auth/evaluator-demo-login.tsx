"use client";

import * as React from "react";
import { AlertCircle, Briefcase, GraduationCap, Loader2, Shield, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

interface DemoRoleOption {
  role: UserRole;
  label: string;
  description: string;
  buttonLabel: string;
  loadingLabel: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  iconContainerClass: string;
  buttonVariant: ButtonVariant;
}

const DEMO_ROLE_OPTIONS: readonly DemoRoleOption[] = [
  {
    role: "student",
    label: "Student Demo",
    description: "Explore queues, join a queue, view tickets and notifications.",
    buttonLabel: "Login as Student",
    loadingLabel: "Signing in as Student...",
    icon: GraduationCap,
    iconContainerClass: "bg-lavender text-lavender-foreground",
    buttonVariant: "accent",
  },
  {
    role: "staff",
    label: "Staff Demo",
    description: "Manage assigned queues, call next, complete and skip tickets.",
    buttonLabel: "Login as Staff",
    loadingLabel: "Signing in as Staff...",
    icon: Briefcase,
    iconContainerClass: "bg-[#FEF3C7] text-[#78350F]",
    buttonVariant: "secondary",
  },
  {
    role: "admin",
    label: "Admin Demo",
    description: "Manage queues, verify students, assign staff and manage users.",
    buttonLabel: "Login as Admin",
    loadingLabel: "Signing in as Admin...",
    icon: Shield,
    iconContainerClass: "bg-[#CCFBF1] text-[#0F5132]",
    buttonVariant: "primary",
  },
];

export function EvaluatorDemoLogin() {
  const [pendingRole, setPendingRole] = React.useState<UserRole | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const inFlightRef = React.useRef(false);

  async function handleDemoLogin(role: UserRole) {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setPendingRole(role);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/v1/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { redirectTo?: string };
      };

      if (!response.ok || !payload.success || !payload.data?.redirectTo) {
        setErrorMessage(
          payload.message ??
            "This demo account is currently unavailable. Please sign in manually or check server demo settings."
        );
        inFlightRef.current = false;
        setPendingRole(null);
        return;
      }

      window.location.assign(payload.data.redirectTo);
    } catch {
      setErrorMessage("Network error while starting demo session. Please try again.");
      inFlightRef.current = false;
      setPendingRole(null);
    }
  }

  return (
    <Card id="evaluator-login" className="scroll-mt-24 w-full">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="lavender">
            <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
            Evaluator Access
          </Badge>
          <span className="text-xs font-medium text-muted-foreground">
            Isolated Demo Accounts · Real Role Session
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold leading-snug tracking-tight text-foreground">
            1-Click Evaluator Login
          </h2>
          <CardDescription className="text-sm leading-relaxed">
            Explore QueueCast using dedicated demo accounts. Choose a role to enter the application
            instantly.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border-2 border-danger/40 bg-danger/10 p-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          {DEMO_ROLE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isLoading = pendingRole === option.role;
            const isDisabled = pendingRole !== null;

            return (
              <div
                key={option.role}
                className={cn(
                  "flex h-full flex-col justify-between rounded-xl border-2 border-foreground bg-background p-4 shadow-box-sm transition-[transform,box-shadow] duration-100",
                  !isDisabled && "hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-box"
                )}
              >
                <div className="space-y-3">
                  <div
                    className={cn(
                      "inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-foreground",
                      option.iconContainerClass
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden={true} />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-base font-bold leading-snug text-foreground">
                      {option.label}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {option.description}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant={option.buttonVariant}
                  size="md"
                  className="mt-4 h-auto min-h-10 w-full px-3 py-2 text-center leading-tight"
                  disabled={isDisabled}
                  aria-busy={isLoading}
                  onClick={() => handleDemoLogin(option.role)}
                >
                  {isLoading ? (
                    <>
                      <Loader2
                        className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      <span>{option.loadingLabel}</span>
                    </>
                  ) : (
                    <span>{option.buttonLabel}</span>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
