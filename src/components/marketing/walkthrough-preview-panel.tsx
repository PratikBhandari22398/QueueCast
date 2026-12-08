"use client";

import * as React from "react";
import {
  BellRing,
  CheckCircle2,
  ClipboardList,
  Layers,
  Lock,
  Megaphone,
  RefreshCw,
  SkipForward,
  Ticket,
} from "lucide-react";
import type {
  FlowStep,
  RoleConfig,
  WalkthroughRole,
} from "@/components/marketing/walkthrough-data";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface WalkthroughPreviewPanelProps {
  roleConfig: RoleConfig;
  selectedRole: WalkthroughRole;
  activeStep: FlowStep;
}

function StudentPreviewMetrics({ activeStep }: { activeStep: FlowStep }): React.ReactElement {
  return (
    <dl className="mt-4 grid grid-cols-3 gap-2.5 text-center">
      <div className="rounded-xl border-2 border-foreground bg-surface p-2.5">
        <dt className="text-[11px] font-bold text-muted-foreground">Students Ahead</dt>
        <dd className="mt-0.5 font-mono text-lg font-black text-foreground">
          {activeStep.studentsAhead}
        </dd>
      </div>
      <div className="rounded-xl border-2 border-foreground bg-surface p-2.5">
        <dt className="text-[11px] font-bold text-muted-foreground">Now Serving</dt>
        <dd className="mt-0.5 font-mono text-lg font-black text-foreground">
          {activeStep.nowServing}
        </dd>
      </div>
      <div className="rounded-xl border-2 border-foreground bg-surface p-2.5">
        <dt className="text-[11px] font-bold text-muted-foreground">Sync</dt>
        <dd className="mt-0.5 text-xs font-extrabold text-primary">Realtime</dd>
      </div>
    </dl>
  );
}

function StudentPreviewPane({ activeStep }: { activeStep: FlowStep }): React.ReactElement {
  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-xl border-2 border-foreground bg-lavender/60 p-3 text-xs font-bold text-foreground">
        <span className="inline-flex items-center gap-1.5">
          <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{activeStep.studentBanner}</span>
        </span>
      </div>

      <div className="rounded-2xl border-2 border-foreground bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Bonafide Certificate Desk · Block A-104
            </p>
            <p className="mt-0.5 font-mono text-2xl font-black text-foreground">
              {activeStep.ticketCode}
            </p>
          </div>
          <Badge variant={activeStep.ticketVariant}>{activeStep.ticketStatus}</Badge>
        </div>

        <StudentPreviewMetrics activeStep={activeStep} />

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-foreground bg-surface px-3 py-1.5 text-xs font-bold text-foreground">
            <Ticket className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>
              {activeStep.id === "rejoin"
                ? "Rejoin Issues End Ticket (#BON-024)"
                : "Duplicate Join Guard Active (409)"}
            </span>
          </span>
          {activeStep.id === "rejoin" ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-foreground bg-[#CCFBF1] px-3 py-1.5 text-xs font-extrabold text-[#0F5132]">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>FIFO Fair Order Preserved</span>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TeacherActionBadges({ stepId }: { stepId: FlowStep["id"] }): React.ReactElement {
  return (
    <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
      <div
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-foreground px-3 py-2 text-xs font-extrabold",
          stepId === "call"
            ? "bg-lavender text-foreground shadow-box-sm"
            : "bg-foreground text-surface"
        )}
      >
        <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Call Next Student</span>
      </div>
      <div
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-foreground px-3 py-2 text-xs font-extrabold",
          stepId === "complete"
            ? "bg-[#CCFBF1] text-[#0F5132] shadow-box-sm"
            : "bg-surface text-foreground"
        )}
      >
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Mark Completed</span>
      </div>
      <div
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-foreground px-3 py-2 text-xs font-extrabold",
          stepId === "rejoin"
            ? "bg-[#FFE4E6] text-[#881337] shadow-box-sm"
            : "bg-surface text-foreground"
        )}
      >
        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Skip / No-Show</span>
      </div>
    </div>
  );
}

function TeacherPreviewPane({ activeStep }: { activeStep: FlowStep }): React.ReactElement {
  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-xl border-2 border-foreground bg-[#CCFBF1] p-3 text-xs font-extrabold text-[#0F5132]">
        {activeStep.teacherHeadline}
      </div>

      <div className="rounded-2xl border-2 border-foreground bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Assigned Counter Service Control
            </p>
            <p className="mt-0.5 font-mono text-2xl font-black text-foreground">
              Serving: {activeStep.nowServing}
            </p>
          </div>
          <Badge variant="outline">Assigned Staff Only</Badge>
        </div>
        <p className="mt-2 text-xs font-medium text-muted-foreground">
          {activeStep.teacherActionNote}
        </p>
        <TeacherActionBadges stepId={activeStep.id} />
      </div>
    </div>
  );
}

function AdminPreviewPane({ activeStep }: { activeStep: FlowStep }): React.ReactElement {
  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border-2 border-foreground bg-background p-3">
          <p className="text-[11px] font-bold uppercase text-muted-foreground">Student Gate</p>
          <p className="mt-1 text-sm font-black text-foreground">ID Verified</p>
          <p className="text-[11px] text-muted-foreground">Pending blocked on server</p>
        </div>
        <div className="rounded-xl border-2 border-foreground bg-background p-3">
          <p className="text-[11px] font-bold uppercase text-muted-foreground">Queue Status</p>
          <p className="mt-1 text-sm font-black text-foreground">{activeStep.ticketCode}</p>
          <p className="text-[11px] text-muted-foreground">{activeStep.adminQueueState}</p>
        </div>
        <div className="rounded-xl border-2 border-foreground bg-background p-3">
          <p className="text-[11px] font-bold uppercase text-muted-foreground">Staff Assignment</p>
          <p className="mt-1 text-sm font-black text-foreground">Scoped Desk</p>
          <p className="text-[11px] text-muted-foreground">PostgreSQL RLS enforced</p>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-foreground bg-background p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-foreground">
            <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Recorded Governance Audit Event (Sample)</span>
          </span>
          <Badge variant="lavender">PostgreSQL Log</Badge>
        </div>
        <p className="mt-2 rounded-lg border border-foreground/30 bg-surface px-3 py-2 font-mono text-xs font-bold text-foreground">
          {activeStep.adminAuditEvent}
        </p>
      </div>
    </div>
  );
}

function RoleCapabilitiesCard({ roleConfig }: { roleConfig: RoleConfig }): React.ReactElement {
  return (
    <div className="flex flex-col justify-between rounded-2xl border-2 border-foreground bg-surface p-5 shadow-box-sm lg:col-span-5">
      <div className="space-y-4">
        <div>
          <Badge variant="outline">ROLE SUMMARY</Badge>
          <h3 className="mt-2.5 text-xl font-black text-foreground">{roleConfig.title}</h3>
          <p className="mt-1 text-sm font-medium text-muted-foreground">{roleConfig.subtitle}</p>
        </div>
        <div className="rounded-xl border-2 border-foreground bg-lavender/60 p-3 text-xs font-bold text-foreground">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{roleConfig.guardSummary}</span>
          </div>
        </div>
        <ul className="space-y-2 text-xs font-semibold leading-relaxed text-foreground sm:text-sm">
          {roleConfig.capabilities.map((cap) => (
            <li key={cap} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{cap}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Interactive preview pane displaying role properties alongside the simulated workflow step.
 */
export function WalkthroughPreviewPanel({
  roleConfig,
  selectedRole,
  activeStep,
}: WalkthroughPreviewPanelProps): React.ReactElement {
  return (
    <div
      role="tabpanel"
      id={`walkthrough-panel-${roleConfig.id}`}
      aria-labelledby={`walkthrough-tab-${roleConfig.id}`}
      className="mt-6 grid gap-6 lg:grid-cols-12"
    >
      <RoleCapabilitiesCard roleConfig={roleConfig} />

      <div className="rounded-2xl border-2 border-foreground bg-surface p-5 shadow-box-sm lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground pb-3.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-foreground">
              Sample UI Layout · Step {activeStep.order}: {activeStep.label}
            </span>
          </div>
          <Badge variant={activeStep.ticketVariant}>{activeStep.ticketStatus}</Badge>
        </div>

        <p className="mt-3 text-xs font-semibold text-muted-foreground">
          Flow event: <span className="text-foreground">{activeStep.shortAction}</span>
        </p>

        {selectedRole === "student" ? <StudentPreviewPane activeStep={activeStep} /> : null}
        {selectedRole === "teacher" ? <TeacherPreviewPane activeStep={activeStep} /> : null}
        {selectedRole === "admin" ? <AdminPreviewPane activeStep={activeStep} /> : null}
      </div>
    </div>
  );
}
