import type { Database } from "./database";

export type {
  ApprovalStatus,
  Database,
  Json,
  NotificationType,
  TicketStatus,
  UserRole,
} from "./database";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type StudentVerificationRow = Database["public"]["Tables"]["student_verifications"]["Row"];
export type QueueRow = Database["public"]["Tables"]["queues"]["Row"];
export type StaffAssignmentRow = Database["public"]["Tables"]["staff_assignments"]["Row"];
export type QueueTicketRow = Database["public"]["Tables"]["queue_tickets"]["Row"];
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
export type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];
