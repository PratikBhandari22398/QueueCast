import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { PUBLIC_QUEUE_PROJECTION } from "@/services/queue.service";
import type { StaffQueueDetail, StaffQueueSummary, StaffTicketItem } from "@/services/staff-types";
import type { TicketStatus } from "@/types";

export type { StaffQueueDetail, StaffQueueSummary, StaffTicketItem };

const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_SERVER_ERROR = 500;
const RECENT_ACTIVITY_LIMIT = 12;

/**
 * Verifies that an Office Staff account is explicitly assigned to the target queue.
 */
export async function ensureStaffQueueAccess(staffId: string, queueId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: assignment, error } = await supabase
    .from("staff_assignments")
    .select("id")
    .eq("staff_id", staffId)
    .eq("queue_id", queueId)
    .maybeSingle();

  if (error || !assignment) {
    throw new AppError("You are not assigned to manage this queue.", HTTP_FORBIDDEN, "FORBIDDEN");
  }
}

/**
 * Lists only the campus queues assigned to the authenticated staff member with live ticket totals.
 */
export async function listStaffAssignedQueues(staffId: string): Promise<StaffQueueSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data: assignments, error: assignErr } = await supabase
    .from("staff_assignments")
    .select("queue_id")
    .eq("staff_id", staffId);

  if (assignErr) {
    throw new AppError(
      "Failed to retrieve your queue assignments.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  const queueIds = (assignments ?? []).map((a) => a.queue_id);
  if (queueIds.length === 0) {
    return [];
  }

  const [queuesRes, ticketsRes] = await Promise.all([
    supabase
      .from("queues")
      .select(`${PUBLIC_QUEUE_PROJECTION}, current_ticket_id`)
      .in("id", queueIds)
      .order("name", { ascending: true }),
    supabase.from("queue_tickets").select("queue_id, status").in("queue_id", queueIds),
  ]);

  if (queuesRes.error || ticketsRes.error) {
    throw new AppError(
      "Failed to load assigned queue summaries.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  const counts = new Map<
    string,
    { waiting: number; called: number; completed: number; skipped: number }
  >(queueIds.map((id) => [id, { waiting: 0, called: 0, completed: 0, skipped: 0 }]));

  for (const ticket of ticketsRes.data ?? []) {
    const entry = counts.get(ticket.queue_id);
    if (entry) {
      entry[ticket.status] += 1;
    }
  }

  return (queuesRes.data ?? []).map((queue) => {
    const c = counts.get(queue.id) ?? { waiting: 0, called: 0, completed: 0, skipped: 0 };
    return {
      id: queue.id,
      name: queue.name,
      officeName: queue.office_name,
      description: queue.description,
      ticketPrefix: queue.ticket_prefix,
      isActive: queue.is_active,
      currentTicketId: queue.current_ticket_id,
      currentTicketCode: queue.current_ticket_code,
      waitingCount: c.waiting,
      calledCount: c.called,
      completedCount: c.completed,
      skippedCount: c.skipped,
      updatedAt: queue.updated_at,
    };
  });
}

async function fetchActiveStudentNames(studentIds: string[]): Promise<Map<string, string>> {
  const studentNames = new Map<string, string>();
  if (studentIds.length === 0) {
    return studentNames;
  }

  const supabase = await createSupabaseServerClient();
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", studentIds);

  if (error) {
    throw new AppError(
      "Failed to retrieve active ticket display names.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  for (const profile of profiles ?? []) {
    studentNames.set(profile.id, profile.full_name);
  }
  return studentNames;
}

interface TicketRowForStaff {
  id: string;
  queue_id: string;
  student_id: string;
  ticket_code: string;
  sequence_number: number;
  status: TicketStatus;
  created_at: string;
  called_at: string | null;
  completed_at: string | null;
  skipped_at: string | null;
}

function summarizeStaffTickets(allTickets: TicketRowForStaff[], studentNames: Map<string, string>) {
  let waitingCount = 0;
  let calledCount = 0;
  let completedCount = 0;
  let skippedCount = 0;
  let currentlyCalledTicket: StaffTicketItem | null = null;
  const waitingTickets: StaffTicketItem[] = [];

  for (const t of allTickets) {
    const mapped: StaffTicketItem = {
      id: t.id,
      queueId: t.queue_id,
      ticketCode: t.ticket_code,
      sequenceNumber: t.sequence_number,
      status: t.status,
      studentName: studentNames.get(t.student_id) ?? "Verified Student",
      createdAt: t.created_at,
      calledAt: t.called_at,
    };
    if (t.status === "waiting") {
      waitingCount += 1;
      waitingTickets.push(mapped);
    } else if (t.status === "called") {
      calledCount += 1;
      currentlyCalledTicket = mapped;
    } else if (t.status === "completed") {
      completedCount += 1;
    } else if (t.status === "skipped") {
      skippedCount += 1;
    }
  }

  return {
    waitingCount,
    calledCount,
    completedCount,
    skippedCount,
    currentlyCalledTicket,
    waitingTickets,
  };
}

/**
 * Loads ordered waiting tickets, currently called ticket, and recent transitions for a staff counter.
 */
export async function getStaffQueueDetail(
  staffId: string,
  queueId: string
): Promise<StaffQueueDetail> {
  const supabase = await createSupabaseServerClient();
  const [, queueRes, ticketsRes] = await Promise.all([
    ensureStaffQueueAccess(staffId, queueId),
    supabase
      .from("queues")
      .select(`${PUBLIC_QUEUE_PROJECTION}, current_ticket_id`)
      .eq("id", queueId)
      .maybeSingle(),
    supabase
      .from("queue_tickets")
      .select(
        "id, queue_id, student_id, ticket_code, sequence_number, status, created_at, called_at, completed_at, skipped_at"
      )
      .eq("queue_id", queueId)
      .order("sequence_number", { ascending: true }),
  ]);

  if (queueRes.error) {
    throw new AppError("Failed to retrieve queue details.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }
  if (!queueRes.data) {
    throw new AppError("Queue not found.", HTTP_NOT_FOUND, "NOT_FOUND");
  }
  if (ticketsRes.error) {
    throw new AppError("Failed to retrieve queue tickets.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }

  const allTickets = ticketsRes.data ?? [];
  const activeStudentIds = Array.from(
    new Set(
      allTickets
        .filter((t) => t.status === "waiting" || t.status === "called")
        .map((t) => t.student_id)
    )
  );
  const studentNames = await fetchActiveStudentNames(activeStudentIds);
  const summary = summarizeStaffTickets(allTickets, studentNames);

  const recentActivity = [...allTickets]
    .sort((a, b) => b.sequence_number - a.sequence_number)
    .slice(0, RECENT_ACTIVITY_LIMIT)
    .map((t) => ({
      id: t.id,
      ticketCode: t.ticket_code,
      status: t.status,
      createdAt: t.created_at,
      calledAt: t.called_at,
      completedAt: t.completed_at,
      skippedAt: t.skipped_at,
    }));

  const q = queueRes.data;
  return {
    queue: {
      id: q.id,
      name: q.name,
      officeName: q.office_name,
      description: q.description,
      ticketPrefix: q.ticket_prefix,
      isActive: q.is_active,
      currentTicketId: q.current_ticket_id,
      currentTicketCode: q.current_ticket_code,
      waitingCount: summary.waitingCount,
      calledCount: summary.calledCount,
      completedCount: summary.completedCount,
      skippedCount: summary.skippedCount,
      updatedAt: q.updated_at,
    },
    currentlyCalledTicket: summary.currentlyCalledTicket,
    waitingTickets: summary.waitingTickets,
    recentActivity,
  };
}
