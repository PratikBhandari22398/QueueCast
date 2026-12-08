"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Layers,
  Lock,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  SkipForward,
  Ticket,
  UserCheck,
} from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type WalkthroughRole = "student" | "teacher" | "admin";
type FlowStepId = "join" | "two_ahead" | "call" | "complete" | "rejoin";

interface RoleConfig {
  id: WalkthroughRole;
  buttonLabel: string;
  title: string;
  subtitle: string;
  routes: string[];
  guardSummary: string;
  capabilities: string[];
}

interface FlowStep {
  id: FlowStepId;
  order: string;
  label: string;
  shortAction: string;
  ticketCode: string;
  ticketStatus: string;
  ticketVariant: BadgeVariant;
  studentsAhead: string;
  nowServing: string;
  studentBanner: string;
  teacherHeadline: string;
  teacherActionNote: string;
  adminAuditEvent: string;
  adminQueueState: string;
}

const STUDENT_ROLE: RoleConfig = {
  id: "student",
  buttonLabel: "Student View",
  title: "Verified Student Portal",
  subtitle: "Join open queues, track turns ahead, and get alerted two spots early.",
  routes: ["/student"],
  guardSummary: "Requires Admin ID approval before joining queues.",
  capabilities: [
    "Claim 1 active ticket per open queue",
    "Get alerted once when 2 peers remain ahead",
    "Rejoin at the end of line if skipped",
  ],
};

const ROLE_OPTIONS: readonly RoleConfig[] = [
  STUDENT_ROLE,
  {
    id: "teacher",
    buttonLabel: "Teacher View",
    title: "Office Staff / Teacher Counter Desk",
    subtitle: "Call waiting students in FIFO order and update counter status.",
    routes: ["/staff"],
    guardSummary: "Scoped strictly to assigned counters only.",
    capabilities: [
      "Call next waiting ticket atomically",
      "Mark completed turns closed permanently",
      "Flag absent turns as Skipped / No-Show",
    ],
  },
  {
    id: "admin",
    buttonLabel: "Admin View",
    title: "Campus Administrator Console",
    subtitle: "Approve students, manage queues, assign staff, and monitor audit logs.",
    routes: ["/admin"],
    guardSummary: "Role-gated console with PostgreSQL audit trail.",
    capabilities: [
      "Approve or reject pending Student IDs",
      "Create, activate, or pause campus queues",
      "Assign teachers to specific office desks",
    ],
  },
];

const INITIAL_FLOW_STEP: FlowStep = {
  id: "join",
  order: "01",
  label: "Join Queue",
  shortAction: "Approved student claims a unique FIFO ticket",
  ticketCode: "BON-018",
  ticketStatus: "WAITING",
  ticketVariant: "lavender",
  studentsAhead: "3",
  nowServing: "BON-014",
  studentBanner: "Sample ticket BON-018 issued for Bonafide Certificate Desk.",
  teacherHeadline: "Waiting Line Updated: +1 Student Joined",
  teacherActionNote: "BON-018 appended cleanly after BON-017 in FIFO sequence.",
  adminAuditEvent: "ticket_joined (queue_ticket)",
  adminQueueState: "Active · 4 Waiting · Staff Assigned",
};

const FLOW_STEPS: readonly FlowStep[] = [
  INITIAL_FLOW_STEP,
  {
    id: "two_ahead",
    order: "02",
    label: "2-Ahead Alert",
    shortAction: "Committed queue advance leaves 2 peers ahead",
    ticketCode: "BON-018",
    ticketStatus: "2 AHEAD ALERT",
    ticketVariant: "warning",
    studentsAhead: "2",
    nowServing: "BON-015",
    studentBanner: "Two students remain ahead of BON-018. Proceed toward Counter B-04.",
    teacherHeadline: "Currently Serving BON-015 · Next Up: BON-016",
    teacherActionNote: "Server dispatches a single private turn alert to BON-018.",
    adminAuditEvent: "two_ahead_notified (notification)",
    adminQueueState: "Active · 3 Waiting · 1 Completed",
  },
  {
    id: "call",
    order: "03",
    label: "Call Next",
    shortAction: "Assigned teacher calls BON-018 to the counter",
    ticketCode: "BON-018",
    ticketStatus: "CALLED — GO TO COUNTER",
    ticketVariant: "success",
    studentsAhead: "0",
    nowServing: "BON-018",
    studentBanner: "Live Sync Active: Your ticket BON-018 is called at Counter B-04.",
    teacherHeadline: "Currently Serving: BON-018",
    teacherActionNote: "Atomic Call Next locks BON-018; Mark Completed & Skip enabled.",
    adminAuditEvent: "ticket_called (queue_ticket)",
    adminQueueState: "Active · Serving BON-018 · Counter Busy",
  },
  {
    id: "complete",
    order: "04",
    label: "Complete",
    shortAction: "Teacher marks served turn permanently complete",
    ticketCode: "BON-018",
    ticketStatus: "COMPLETED",
    ticketVariant: "success",
    studentsAhead: "—",
    nowServing: "None",
    studentBanner: "Turn completed. BON-018 archived cleanly in Ticket History.",
    teacherHeadline: "Counter Ready · No Ticket Currently Called",
    teacherActionNote: "BON-018 cannot return to active queue; Ready for Call Next.",
    adminAuditEvent: "ticket_completed (queue_ticket)",
    adminQueueState: "Active · 0 Called · History Recorded",
  },
  {
    id: "rejoin",
    order: "05",
    label: "Skip / Rejoin",
    shortAction: "Absent turn skipped -> new ticket at end of queue",
    ticketCode: "BON-024",
    ticketStatus: "NEW END TICKET",
    ticketVariant: "danger",
    studentsAhead: "5",
    nowServing: "BON-019",
    studentBanner: "BON-018 marked Skipped / No-Show -> Rejoin issued BON-024 at line end.",
    teacherHeadline: "BON-018 Skipped · Rejoined Applicant Issued BON-024",
    teacherActionNote: "Prior skipped slot is never restored; FIFO order stays fair.",
    adminAuditEvent: "ticket_skipped -> ticket_rejoined",
    adminQueueState: "Active · Strict FIFO Order Enforced",
  },
];

function getRoleIcon(role: WalkthroughRole) {
  switch (role) {
    case "student":
      return GraduationCap;
    case "teacher":
      return UserCheck;
    case "admin":
      return ShieldCheck;
  }
}

export function RoleWalkthrough() {
  const [selectedRole, setSelectedRole] = React.useState<WalkthroughRole>("student");
  const [stepIndex, setStepIndex] = React.useState<number>(0);

  const roleConfig = ROLE_OPTIONS.find((item) => item.id === selectedRole) ?? STUDENT_ROLE;
  const activeStep = FLOW_STEPS[stepIndex] ?? INITIAL_FLOW_STEP;

  function handleNextStep() {
    setStepIndex((prev) => (prev + 1) % FLOW_STEPS.length);
  }

  return (
    <section
      id="role-walkthrough"
      aria-labelledby="role-walkthrough-heading"
      className="border-b-2 border-foreground bg-surface py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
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

        {/* Main Interactive Walkthrough Frame */}
        <div className="mt-8 rounded-3xl border-2 border-foreground bg-background p-4 shadow-box-lg sm:p-6">
          {/* Role Selector Bar */}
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
                    onClick={() => setSelectedRole(role.id)}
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
              onClick={handleNextStep}
              className={getButtonClassName(
                "primary",
                "sm",
                "whitespace-nowrap self-start md:self-auto"
              )}
            >
              <span>Simulate Next Step ({activeStep.order}/05)</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Request Flow Step Selector */}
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
                    onClick={() => setStepIndex(idx)}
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

          {/* Active Role Content Panel */}
          <div
            role="tabpanel"
            id={`walkthrough-panel-${roleConfig.id}`}
            aria-labelledby={`walkthrough-tab-${roleConfig.id}`}
            className="mt-6 grid gap-6 lg:grid-cols-12"
          >
            {/* Left Column: Role Properties & Capabilities */}
            <div className="flex flex-col justify-between rounded-2xl border-2 border-foreground bg-surface p-5 shadow-box-sm lg:col-span-5">
              <div className="space-y-4">
                <div>
                  <Badge variant="outline">ROLE SUMMARY</Badge>
                  <h3 className="mt-2.5 text-xl font-black text-foreground">{roleConfig.title}</h3>
                  <p className="mt-1 text-sm font-medium text-muted-foreground">
                    {roleConfig.subtitle}
                  </p>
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
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right Column: Live Illustrative Screen Preview for Selected Role + Step */}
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

              {selectedRole === "student" ? (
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

                    <dl className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                      <div className="rounded-xl border-2 border-foreground bg-surface p-2.5">
                        <dt className="text-[11px] font-bold text-muted-foreground">
                          Students Ahead
                        </dt>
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
              ) : null}

              {selectedRole === "teacher" ? (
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

                    <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div
                        className={cn(
                          "inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-foreground px-3 py-2 text-xs font-extrabold",
                          activeStep.id === "call"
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
                          activeStep.id === "complete"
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
                          activeStep.id === "rejoin"
                            ? "bg-[#FFE4E6] text-[#881337] shadow-box-sm"
                            : "bg-surface text-foreground"
                        )}
                      >
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Skip / No-Show</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {selectedRole === "admin" ? (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border-2 border-foreground bg-background p-3">
                      <p className="text-[11px] font-bold uppercase text-muted-foreground">
                        Student Gate
                      </p>
                      <p className="mt-1 text-sm font-black text-foreground">ID Verified</p>
                      <p className="text-[11px] text-muted-foreground">Pending blocked on server</p>
                    </div>
                    <div className="rounded-xl border-2 border-foreground bg-background p-3">
                      <p className="text-[11px] font-bold uppercase text-muted-foreground">
                        Queue Status
                      </p>
                      <p className="mt-1 text-sm font-black text-foreground">
                        {activeStep.ticketCode}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {activeStep.adminQueueState}
                      </p>
                    </div>
                    <div className="rounded-xl border-2 border-foreground bg-background p-3">
                      <p className="text-[11px] font-bold uppercase text-muted-foreground">
                        Staff Assignment
                      </p>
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
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
