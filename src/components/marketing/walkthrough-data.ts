import type { BadgeVariant } from "@/components/ui/badge";

export type WalkthroughRole = "student" | "teacher" | "admin";
export type FlowStepId = "join" | "two_ahead" | "call" | "complete" | "rejoin";

export interface RoleConfig {
  id: WalkthroughRole;
  buttonLabel: string;
  title: string;
  subtitle: string;
  routes: string[];
  guardSummary: string;
  capabilities: string[];
}

export interface FlowStep {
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

export const STUDENT_ROLE: RoleConfig = {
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

export const ROLE_OPTIONS: readonly RoleConfig[] = [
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

export const INITIAL_FLOW_STEP: FlowStep = {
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

export const FLOW_STEPS: readonly FlowStep[] = [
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
