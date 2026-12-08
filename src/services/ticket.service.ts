import "server-only";

import { unwrapFirstRow } from "@/lib/db/postgrest";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { PUBLIC_QUEUE_PROJECTION } from "@/services/queue.service";
import type { QueueTicketRow, TicketStatus } from "@/types";

export interface TicketWithMetrics {
  ticketId: string;
  queueId: string;
  queueName: string;
  officeName: string;
  ticketCode: string;
  status: TicketStatus;
  sequenceNumber: number;
  studentsAhead: number;
  totalWaiting: number;
  currentlyServingCode: string | null;
  queueIsActive: boolean;
  estimatedWaitTime: null;
  createdAt: string;
  calledAt: string | null;
}

export interface StudentTicketHistoryItem {
  id: string;
  queueId: string;
  queueName: string;
  officeName: string;
  ticketCode: string;
  sequenceNumber: number;
  status: TicketStatus;
  createdAt: string;
  calledAt: string | null;
  completedAt: string | null;
  skippedAt: string | null;
}

export function mapQueueRpcError(error: { code?: string; message?: string } | null): AppError {
  const code = error?.code ?? "";
  const msg = error?.message ?? "";

  if (code === "28000" || msg.includes("UNAUTHORIZED")) {
    return new AppError("Authentication required.", 401, "UNAUTHORIZED");
  }
  if (code === "42501" || msg.includes("FORBIDDEN")) {
    return new AppError("You are not permitted to access this queue operation.", 403, "FORBIDDEN");
  }
  // Check explicit CONFLICT messages before P0002 (call_next raises P0002 when queue is empty).
  if (msg.includes("CONFLICT:") || code === "23514") {
    if (msg.toLowerCase().includes("inactive")) {
      return new AppError(
        "This queue is currently closed and not accepting new tickets.",
        409,
        "CONFLICT"
      );
    }
    if (msg.toLowerCase().includes("no waiting tickets")) {
      return new AppError("No waiting students remain in this queue.", 409, "CONFLICT");
    }
    if (msg.toLowerCase().includes("currently called")) {
      return new AppError(
        "Complete or skip the currently called ticket before calling the next student.",
        409,
        "CONFLICT"
      );
    }
    if (msg.toLowerCase().includes("duplicate active ticket")) {
      return new AppError("You already hold an active ticket in this queue.", 409, "CONFLICT");
    }
    if (msg.toLowerCase().includes("only a currently called ticket")) {
      return new AppError(
        "Only the currently called ticket can be completed or skipped.",
        409,
        "CONFLICT"
      );
    }
    return new AppError("Queue operation conflicts with current ticket state.", 409, "CONFLICT");
  }
  if (
    code === "23505" ||
    msg.toLowerCase().includes("duplicate") ||
    msg.includes("queue_tickets_one_active_per_student_idx")
  ) {
    return new AppError("You already hold an active ticket in this queue.", 409, "CONFLICT");
  }
  if (code === "P0002" || msg.includes("NOT_FOUND")) {
    return new AppError("Requested queue or ticket was not found.", 404, "NOT_FOUND");
  }

  return new AppError("Unable to process queue ticket request right now.", 500, "INTERNAL_ERROR");
}

async function hydrateTicketMetrics(ticket: QueueTicketRow): Promise<TicketWithMetrics> {
  const supabase = await createSupabaseServerClient();

  const [metricsRes, queueRes] = await Promise.all([
    supabase.rpc("get_ticket_position_metrics", { p_ticket_id: ticket.id }),
    supabase.from("queues").select(PUBLIC_QUEUE_PROJECTION).eq("id", ticket.queue_id).maybeSingle(),
  ]);

  if (metricsRes.error) {
    throw mapQueueRpcError(metricsRes.error);
  }

  const metric = Array.isArray(metricsRes.data) ? metricsRes.data[0] : null;
  if (!metric || !queueRes.data) {
    throw new AppError("Ticket position metrics could not be resolved.", 404, "NOT_FOUND");
  }

  return {
    ticketId: ticket.id,
    queueId: ticket.queue_id,
    queueName: queueRes.data.name,
    officeName: queueRes.data.office_name,
    ticketCode: metric.ticket_code,
    status: metric.status,
    sequenceNumber: metric.sequence_number,
    studentsAhead: Number(metric.students_ahead),
    totalWaiting: Number(metric.total_waiting),
    currentlyServingCode: metric.currently_serving_code,
    queueIsActive: metric.queue_is_active,
    // No historical counter service duration is tracked in schema yet; never invent estimates.
    estimatedWaitTime: null,
    createdAt: ticket.created_at,
    calledAt: ticket.called_at,
  };
}

export async function joinQueueAtomic(params: { queueId: string }): Promise<TicketWithMetrics> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("join_queue_atomic", {
    p_queue_id: params.queueId,
  });

  if (error || !data) {
    throw mapQueueRpcError(error);
  }

  const ticket = unwrapFirstRow(data as QueueTicketRow | QueueTicketRow[]);
  if (!ticket) {
    throw new AppError("Ticket creation did not return a valid record.", 500, "INTERNAL_ERROR");
  }

  return hydrateTicketMetrics(ticket);
}

export async function getStudentActiveTickets(studentId: string): Promise<TicketWithMetrics[]> {
  const supabase = await createSupabaseServerClient();

  const { data: tickets, error } = await supabase
    .from("queue_tickets")
    .select(
      "id, queue_id, student_id, ticket_code, sequence_number, status, created_at, called_at, completed_at, skipped_at, processed_by"
    )
    .eq("student_id", studentId)
    .in("status", ["waiting", "called"])
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError("Failed to retrieve active tickets.", 500, "INTERNAL_ERROR");
  }

  if (!tickets || tickets.length === 0) {
    return [];
  }

  return Promise.all(tickets.map((ticket) => hydrateTicketMetrics(ticket)));
}

export async function getTicketPositionForActor(ticketId: string): Promise<TicketWithMetrics> {
  const supabase = await createSupabaseServerClient();

  const { data: metricsRows, error: metricsError } = await supabase.rpc(
    "get_ticket_position_metrics",
    { p_ticket_id: ticketId }
  );

  if (metricsError) {
    throw mapQueueRpcError(metricsError);
  }

  const metric = Array.isArray(metricsRows) ? metricsRows[0] : null;
  if (!metric) {
    throw new AppError("Ticket not found.", 404, "NOT_FOUND");
  }

  const [ticketRes, queueRes] = await Promise.all([
    supabase.from("queue_tickets").select("created_at, called_at").eq("id", ticketId).maybeSingle(),
    supabase.from("queues").select("name, office_name").eq("id", metric.queue_id).maybeSingle(),
  ]);

  if (ticketRes.error || queueRes.error || !queueRes.data) {
    throw new AppError("Failed to load ticket metadata.", 500, "INTERNAL_ERROR");
  }

  return {
    ticketId: metric.ticket_id,
    queueId: metric.queue_id,
    queueName: queueRes.data.name,
    officeName: queueRes.data.office_name,
    ticketCode: metric.ticket_code,
    status: metric.status,
    sequenceNumber: metric.sequence_number,
    studentsAhead: Number(metric.students_ahead),
    totalWaiting: Number(metric.total_waiting),
    currentlyServingCode: metric.currently_serving_code,
    queueIsActive: metric.queue_is_active,
    estimatedWaitTime: null,
    createdAt: ticketRes.data?.created_at ?? new Date().toISOString(),
    calledAt: ticketRes.data?.called_at ?? null,
  };
}

export async function getStudentTicketHistory(
  studentId: string,
  page = 1,
  limit = 20,
  statusFilter?: TicketStatus | "all"
): Promise<{ items: StudentTicketHistoryItem[]; total: number; page: number; limit: number }> {
  const supabase = await createSupabaseServerClient();
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const from = (safePage - 1) * safeLimit;
  const to = from + safeLimit - 1;

  let query = supabase
    .from("queue_tickets")
    .select(
      "id, queue_id, ticket_code, sequence_number, status, created_at, called_at, completed_at, skipped_at",
      { count: "exact" }
    )
    .eq("student_id", studentId);

  if (statusFilter && statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const {
    data: tickets,
    count,
    error,
  } = await query.order("created_at", { ascending: false }).range(from, to);

  if (error) {
    throw new AppError("Failed to load ticket history.", 500, "INTERNAL_ERROR");
  }

  const rows = tickets ?? [];
  if (rows.length === 0) {
    return { items: [], total: count ?? 0, page: safePage, limit: safeLimit };
  }

  const queueIds = Array.from(new Set(rows.map((r) => r.queue_id)));
  const { data: queues } = await supabase
    .from("queues")
    .select("id, name, office_name")
    .in("id", queueIds);

  const queueMap = new Map((queues ?? []).map((q) => [q.id, q]));

  return {
    items: rows.map((row) => {
      const queue = queueMap.get(row.queue_id);
      return {
        id: row.id,
        queueId: row.queue_id,
        queueName: queue?.name ?? "Campus Queue",
        officeName: queue?.office_name ?? "Administrative Office",
        ticketCode: row.ticket_code,
        sequenceNumber: row.sequence_number,
        status: row.status,
        createdAt: row.created_at,
        calledAt: row.called_at,
        completedAt: row.completed_at,
        skippedAt: row.skipped_at,
      };
    }),
    total: count ?? rows.length,
    page: safePage,
    limit: safeLimit,
  };
}

/**
 * Allows an approved student whose previous ticket was marked `skipped` to obtain a brand-new
 * ticket at the end of the queue via `join_queue_atomic` without restoring the skipped position.
 */
export async function rejoinFromSkippedTicket(params: {
  studentId: string;
  skippedTicketId: string;
}): Promise<TicketWithMetrics> {
  const supabase = await createSupabaseServerClient();

  const { data: priorTicket, error } = await supabase
    .from("queue_tickets")
    .select("id, queue_id, student_id, status")
    .eq("id", params.skippedTicketId)
    .maybeSingle();

  if (error) {
    throw new AppError("Failed to inspect prior ticket.", 500, "INTERNAL_ERROR");
  }
  if (!priorTicket || priorTicket.student_id !== params.studentId) {
    throw new AppError("Skipped ticket not found.", 404, "NOT_FOUND");
  }
  if (priorTicket.status !== "skipped") {
    throw new AppError(
      "Only skipped tickets require a missed-turn rejoin. Active tickets cannot be duplicated.",
      409,
      "CONFLICT"
    );
  }

  return joinQueueAtomic({ queueId: priorTicket.queue_id });
}

/**
 * Returns recent skipped tickets for queues where the student does not currently hold
 * an active (`waiting` or `called`) ticket, enabling the Rejoin Queue prompt.
 */
export async function getRejoinableSkippedTickets(
  studentId: string
): Promise<StudentTicketHistoryItem[]> {
  const history = await getStudentTicketHistory(studentId, 1, 10);
  const skipped = history.items.filter((t) => t.status === "skipped");
  if (skipped.length === 0) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: activeTickets }, { data: activeQueues }] = await Promise.all([
    supabase
      .from("queue_tickets")
      .select("queue_id")
      .eq("student_id", studentId)
      .in("status", ["waiting", "called"]),
    supabase.from("queues").select("id").eq("is_active", true),
  ]);

  const activeTicketQueueIds = new Set((activeTickets ?? []).map((t) => t.queue_id));
  const openQueueIds = new Set((activeQueues ?? []).map((q) => q.id));
  const seenQueueIds = new Set<string>();

  const result: StudentTicketHistoryItem[] = [];
  for (const item of skipped) {
    if (activeTicketQueueIds.has(item.queueId)) continue;
    if (!openQueueIds.has(item.queueId)) continue;
    if (seenQueueIds.has(item.queueId)) continue;
    seenQueueIds.add(item.queueId);
    result.push(item);
  }
  return result;
}
