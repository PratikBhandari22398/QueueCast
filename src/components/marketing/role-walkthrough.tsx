"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import {
  FLOW_STEPS,
  INITIAL_FLOW_STEP,
  ROLE_OPTIONS,
  STUDENT_ROLE,
  type FlowStep,
  type WalkthroughRole,
} from "@/components/marketing/walkthrough-data";
import { WalkthroughPreviewPanel } from "@/components/marketing/walkthrough-preview-panel";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function getRoleIcon(role: WalkthroughRole): LucideIcon {
  switch (role) {
    case "student":
      return GraduationCap;
    case "teacher":
      return UserCheck;
    case "admin":
      return ShieldCheck;
  }
}

function WalkthroughIntroHeader(): React.ReactElement {
  return (
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
      <div className="max-w-2xl space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="lavender">SAMPLE PREVIEW · NO LOGIN REQUIRED</Badge>
          <Badge variant="outline">Interactive 3-Role Walkthrough</Badge>
        </div>
        <h2
          id="role-walkthrough-heading"
          className="text-3xl font-black tracking-tight text-foreground sm:text-4xl"
        >
          Explore Student, Teacher, and Admin workflows in one click
        </h2>
        <p className="text-sm font-medium leading-relaxed text-muted-foreground sm:text-base">
          Sample preview: switch roles and step through a queue turn without signing in.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          href="/login"
          prefetch={false}
          className={getButtonClassName("outline", "sm", "whitespace-nowrap")}
        >
          <span>Open Live Sign In</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function WalkthroughRoleToolbar({
  selectedRole,
  activeStep,
  onSelectRole,
  onNextStep,
}: {
  selectedRole: WalkthroughRole;
  activeStep: FlowStep;
  onSelectRole: (role: WalkthroughRole) => void;
  onNextStep: () => void;
}): React.ReactElement {
  return (
    <div className="flex flex-col justify-between gap-4 border-b-2 border-foreground pb-5 md:flex-row md:items-center">
      <div
        role="tablist"
        aria-label="QueueCast role view selector"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {ROLE_OPTIONS.map((role) => {
          const Icon = getRoleIcon(role.id);
          const selected = role.id === selectedRole;
          return (
            <button
              key={role.id}
              type="button"
              role="tab"
              id={`walkthrough-tab-${role.id}`}
              aria-selected={selected}
              aria-controls={`walkthrough-panel-${role.id}`}
              onClick={() => onSelectRole(role.id)}
              className={cn(
                "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 px-4 py-2.5 text-sm font-extrabold transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                selected
                  ? "border-foreground bg-lavender text-foreground shadow-box-sm"
                  : "border-foreground/40 bg-surface text-foreground hover:border-foreground hover:bg-surface-muted"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{role.buttonLabel}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onNextStep}
        className={getButtonClassName("primary", "sm", "whitespace-nowrap self-start md:self-auto")}
      >
        <span>Simulate Next Step ({activeStep.order}/05)</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function WalkthroughFlowStepSelector({
  stepIndex,
  onSelectStep,
}: {
  stepIndex: number;
  onSelectStep: (idx: number) => void;
}): React.ReactElement {
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
        Click any workflow stage to inspect live screen response
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {FLOW_STEPS.map((step, idx) => {
          const isActiveStep = idx === stepIndex;
          return (
            <button
              key={step.id}
              type="button"
              aria-pressed={isActiveStep}
              onClick={() => onSelectStep(idx)}
              className={cn(
                "rounded-xl border-2 px-3 py-2 text-left transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                isActiveStep
                  ? "border-foreground bg-foreground text-surface shadow-box-sm"
                  : "border-foreground/30 bg-surface text-foreground hover:border-foreground"
              )}
            >
              <span
                className={cn(
                  "block font-mono text-[10px] font-bold",
                  isActiveStep ? "text-lavender" : "text-primary"
                )}
              >
                STEP {step.order}
              </span>
              <span className="mt-0.5 block text-xs font-extrabold">{step.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Interactive zero-login sample walkthrough showing Student, Teacher, and Admin workflows.
 */
export function RoleWalkthrough(): React.ReactElement {
  const [selectedRole, setSelectedRole] = React.useState<WalkthroughRole>("student");
  const [stepIndex, setStepIndex] = React.useState<number>(0);

  const roleConfig = ROLE_OPTIONS.find((item) => item.id === selectedRole) ?? STUDENT_ROLE;
  const activeStep = FLOW_STEPS[stepIndex] ?? INITIAL_FLOW_STEP;

  return (
    <section
      id="role-walkthrough"
      aria-labelledby="role-walkthrough-heading"
      className="border-b-2 border-foreground bg-surface py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <WalkthroughIntroHeader />

        <div className="mt-8 rounded-3xl border-2 border-foreground bg-background p-4 shadow-box-lg sm:p-6">
          <WalkthroughRoleToolbar
            selectedRole={selectedRole}
            activeStep={activeStep}
            onSelectRole={setSelectedRole}
            onNextStep={() => setStepIndex((prev) => (prev + 1) % FLOW_STEPS.length)}
          />
          <WalkthroughFlowStepSelector stepIndex={stepIndex} onSelectStep={setStepIndex} />
          <WalkthroughPreviewPanel
            roleConfig={roleConfig}
            selectedRole={selectedRole}
            activeStep={activeStep}
          />
        </div>
      </div>
    </section>
  );
}
