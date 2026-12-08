import "server-only";

import { unwrapFirstRow } from "@/lib/db/postgrest";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { PUBLIC_QUEUE_PROJECTION } from "@/services/queue.service";
import {
  getRejoinableSkippedTickets,
  getStudentTicketHistory,
  mapQueueRpcError,
  type StudentTicketHistoryItem,
  type TicketWithMetrics,
} from "@/services/ticket-history.service";
import type { QueueTicketRow } from "@/types";

export {
  getRejoinableSkippedTickets,
  getStudentTicketHistory,
  mapQueueRpcError,
  type StudentTicketHistoryItem,
  type TicketWithMetrics,
};

const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_SERVER_ERROR = 500;

async function hydrateTicketMetrics(ticket: QueueTicketRow): Promise<TicketWithMetrics> {
  const supabase = await createSupabaseServerClient();
  const [metricsRes, queueRes] = await Promise.all([
    supabase.rpc("get_ticket_position_metrics", { p_ticket_id: ticket.id }),
    supabase.from("queues").select(PUBLIC_QUEUE_PROJECTION).eq("id", ticket.queue_id).maybeSingle(),
  ]);

  if (metricsRes.error) {
    throw mapQueueRpcError(metricsRes.error);
  }
  if (queueRes.error) {
    throw new AppError("Failed to retrieve queue metadata.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }

  const metric = Array.isArray(metricsRes.data) ? metricsRes.data[0] : null;
  if (!metric || !queueRes.data) {
    throw new AppError(
      "Ticket position metrics could not be resolved.",
      HTTP_NOT_FOUND,
      "NOT_FOUND"
    );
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

/**
 * Atomically issues a new waiting ticket at the tail of an active campus queue.
 */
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
    throw new AppError(
      "Ticket creation did not return a valid record.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  return hydrateTicketMetrics(ticket);
}

/**
 * Fetches all currently active (`waiting` / `called`) tickets owned by a student with live metrics.
 */
export async function getStudentActiveTickets(studentId: string): Promise<TicketWithMetrics[]> {
  const supabase = await createSupabaseServerClient();
  const { data: tickets, error } = await supabase
    .from("queue_tickets")
    .select(
      "id, queue_id, student_id, ticket_code, sequence_number, status, created_at, called_at, completed_at, skipped_at, processed_by"
    )
    .eq("student_id", studentId)
    .in("status", ["waiting", "called"])
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError("Failed to retrieve active tickets.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }
  if (!tickets || tickets.length === 0) {
    return [];
  }

  return Promise.all(tickets.map((ticket) => hydrateTicketMetrics(ticket)));
}

/**
 * Resolves live non-PII position and serving code metrics for an authorized ticket holder.
 */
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
    throw new AppError("Ticket not found.", HTTP_NOT_FOUND, "NOT_FOUND");
  }

  const [ticketRes, queueRes] = await Promise.all([
    supabase.from("queue_tickets").select("created_at, called_at").eq("id", ticketId).maybeSingle(),
    supabase.from("queues").select("name, office_name").eq("id", metric.queue_id).maybeSingle(),
  ]);

  if (ticketRes.error || queueRes.error || !queueRes.data) {
    throw new AppError("Failed to load ticket metadata.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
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

/**
 * Rejoins a student cleanly at the end of the queue after a `skipped` ticket.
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
    throw new AppError("Failed to inspect prior ticket.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }
  if (!priorTicket || priorTicket.student_id !== params.studentId) {
    throw new AppError("Skipped ticket not found.", HTTP_NOT_FOUND, "NOT_FOUND");
  }
  if (priorTicket.status !== "skipped") {
    throw new AppError(
      "Only skipped tickets require a missed-turn rejoin. Active tickets cannot be duplicated.",
      HTTP_CONFLICT,
      "CONFLICT"
    );
  }

  return joinQueueAtomic({ queueId: priorTicket.queue_id });
}
