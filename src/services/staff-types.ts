import type { TicketStatus } from "@/types";

export interface StaffQueueSummary {
  id: string;
  name: string;
  officeName: string;
  description: string | null;
  ticketPrefix: string;
  isActive: boolean;
  currentTicketId: string | null;
  currentTicketCode: string | null;
  waitingCount: number;
  calledCount: number;
  completedCount: number;
  skippedCount: number;
  updatedAt: string;
}

export interface StaffTicketItem {
  id: string;
  queueId: string;
  ticketCode: string;
  sequenceNumber: number;
  status: TicketStatus;
  studentName: string;
  createdAt: string;
  calledAt: string | null;
}

export interface StaffQueueDetail {
  queue: StaffQueueSummary;
  currentlyCalledTicket: StaffTicketItem | null;
  waitingTickets: StaffTicketItem[];
  recentActivity: Array<{
    id: string;
    ticketCode: string;
    status: TicketStatus;
    createdAt: string;
    calledAt: string | null;
    completedAt: string | null;
    skippedAt: string | null;
  }>;
}
