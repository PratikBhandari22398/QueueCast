import type { TicketStatus } from "@/types";

export const PUBLIC_QUEUE_PROJECTION =
  "id, name, office_name, description, ticket_prefix, is_active, current_ticket_code, updated_at" as const;

export const ADMIN_QUEUE_SELECT =
  "id, name, office_name, description, ticket_prefix, is_active, current_ticket_id, current_ticket_code, next_sequence_number, created_at, updated_at" as const;

export interface AssignedStaffMember {
  id: string;
  fullName: string;
  collegeEmail: string;
}

export interface AdminQueueView {
  id: string;
  name: string;
  officeName: string;
  description: string | null;
  ticketPrefix: string;
  isActive: boolean;
  currentTicketCode: string | null;
  waitingCount: number;
  calledCount: number;
  assignedStaff: AssignedStaffMember[];
  createdAt: string;
  updatedAt: string;
}

export interface StudentQueueView {
  id: string;
  name: string;
  officeName: string;
  description: string | null;
  ticketPrefix: string;
  isActive: boolean;
  currentTicketCode: string | null;
  totalWaiting: number | null;
  myActiveTicket: {
    id: string;
    ticketCode: string;
    status: TicketStatus;
  } | null;
  updatedAt: string;
}
