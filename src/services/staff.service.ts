import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { PUBLIC_QUEUE_PROJECTION } from "@/services/queue.service";
import { mapQueueRpcError } from "@/services/ticket.service";
import type { QueueRow, QueueTicketRow, TicketStatus } from "@/types";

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

async function ensureStaffQueueAccess(staffId: string, queueId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: assignment, error } = await supabase
    .from("staff_assignments")
    .select("id")
    .eq("staff_id", staffId)
    .eq("queue_id", queueId)
    .maybeSingle();

  if (error || !assignment) {
    throw new AppError("You are not assigned to manage this queue.", 403, "FORBIDDEN");
  }
}

export async function listStaffAssignedQueues(staffId: string): Promise<StaffQueueSummary[]> {
  const supabase = await createSupabaseServerClient();

  const { data: assignments, error: assignErr } = await supabase
    .from("staff_assignments")
    .select("queue_id")
    .eq("staff_id", staffId);

  if (assignErr) {
    throw new AppError("Failed to retrieve your queue assignments.", 500, "INTERNAL_ERROR");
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
    throw new AppError("Failed to load assigned queue summaries.", 500, "INTERNAL_ERROR");
  }

  const counts = new Map<
    string,
    { waiting: number; called: number; completed: number; skipped: number }
  >();
  for (const id of queueIds) {
    counts.set(id, { waiting: 0, called: 0, completed: 0, skipped: 0 });
  }
  for (const ticket of ticketsRes.data ?? []) {
    const entry = counts.get(ticket.queue_id);
    if (!entry) continue;
    entry[ticket.status] += 1;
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

export async function getStaffQueueDetail(
  staffId: string,
  queueId: string
): Promise<StaffQueueDetail> {
  await ensureStaffQueueAccess(staffId, queueId);

  const supabase = await createSupabaseServerClient();

  const [queueRes, ticketsRes] = await Promise.all([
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
    throw new AppError("Failed to retrieve queue details.", 500, "INTERNAL_ERROR");
  }
  if (!queueRes.data) {
    throw new AppError("Queue not found.", 404, "NOT_FOUND");
  }
  if (ticketsRes.error) {
    throw new AppError("Failed to retrieve queue tickets.", 500, "INTERNAL_ERROR");
  }

  const allTickets = ticketsRes.data ?? [];
  const activeTickets = allTickets.filter((t) => t.status === "waiting" || t.status === "called");

  // Project ONLY safe display name for active-queue students (never passwords, emails, or verification IDs).
  const activeStudentIds = Array.from(new Set(activeTickets.map((t) => t.student_id)));
  const studentNames = new Map<string, string>();
  if (activeStudentIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", activeStudentIds);

    for (const p of profiles ?? []) {
      studentNames.set(p.id, p.full_name);
    }
  }

  let waitingCount = 0;
  let calledCount = 0;
  let completedCount = 0;
  let skippedCount = 0;
  let currentlyCalledTicket: StaffTicketItem | null = null;
  const waitingTickets: StaffTicketItem[] = [];

  for (const t of allTickets) {
    if (t.status === "waiting") {
      waitingCount += 1;
      waitingTickets.push({
        id: t.id,
        queueId: t.queue_id,
        ticketCode: t.ticket_code,
        sequenceNumber: t.sequence_number,
        status: t.status,
        studentName: studentNames.get(t.student_id) ?? "Verified Student",
        createdAt: t.created_at,
        calledAt: t.called_at,
      });
    } else if (t.status === "called") {
      calledCount += 1;
      currentlyCalledTicket = {
        id: t.id,
        queueId: t.queue_id,
        ticketCode: t.ticket_code,
        sequenceNumber: t.sequence_number,
        status: t.status,
        studentName: studentNames.get(t.student_id) ?? "Verified Student",
        createdAt: t.created_at,
        calledAt: t.called_at,
      };
    } else if (t.status === "completed") {
      completedCount += 1;
    } else if (t.status === "skipped") {
      skippedCount += 1;
    }
  }

  const recentActivity = [...allTickets]
    .sort((a, b) => b.sequence_number - a.sequence_number)
    .slice(0, 12)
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
      waitingCount,
      calledCount,
      completedCount,
      skippedCount,
      updatedAt: q.updated_at,
    },
    currentlyCalledTicket,
    waitingTickets,
    recentActivity,
  };
}

export async function callNextTicketForStaff(params: {
  staffId: string;
  queueId: string;
}): Promise<{ queue: QueueRow; ticket: QueueTicketRow }> {
  await ensureStaffQueueAccess(params.staffId, params.queueId);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("call_next_ticket_atomic", {
    p_queue_id: params.queueId,
  });

  if (error || !data) {
    throw mapQueueRpcError(error);
  }

  const payload = data as unknown as { queue?: QueueRow; ticket?: QueueTicketRow };
  if (!payload.queue || !payload.ticket) {
    throw new AppError("Call next operation returned an invalid response.", 500, "INTERNAL_ERROR");
  }

  return {
    queue: payload.queue,
    ticket: payload.ticket,
  };
}

async function resolveTicketQueueAndVerifyStaff(
  staffId: string,
  ticketId: string
): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data: ticket, error } = await supabase
    .from("queue_tickets")
    .select("id, queue_id")
    .eq("id", ticketId)
    .maybeSingle();

  if (error) {
    throw new AppError("Failed to look up ticket.", 500, "INTERNAL_ERROR");
  }
  if (!ticket) {
    throw new AppError("Ticket not found.", 404, "NOT_FOUND");
  }

  await ensureStaffQueueAccess(staffId, ticket.queue_id);
  return ticket.queue_id;
}

export async function completeTicketForStaff(params: {
  staffId: string;
  ticketId: string;
}): Promise<QueueTicketRow> {
  await resolveTicketQueueAndVerifyStaff(params.staffId, params.ticketId);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("complete_ticket_atomic", {
    p_ticket_id: params.ticketId,
  });

  if (error || !data) {
    throw mapQueueRpcError(error);
  }

  const ticket = Array.isArray(data)
    ? (data[0] as QueueTicketRow | undefined)
    : (data as QueueTicketRow);
  if (!ticket) {
    throw new AppError("Complete operation did not return a ticket record.", 500, "INTERNAL_ERROR");
  }
  return ticket;
}

export async function skipTicketForStaff(params: {
  staffId: string;
  ticketId: string;
}): Promise<QueueTicketRow> {
  await resolveTicketQueueAndVerifyStaff(params.staffId, params.ticketId);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("skip_ticket_atomic", {
    p_ticket_id: params.ticketId,
  });

  if (error || !data) {
    throw mapQueueRpcError(error);
  }

  const ticket = Array.isArray(data)
    ? (data[0] as QueueTicketRow | undefined)
    : (data as QueueTicketRow);
  if (!ticket) {
    throw new AppError("Skip operation did not return a ticket record.", 500, "INTERNAL_ERROR");
  }
  return ticket;
}
