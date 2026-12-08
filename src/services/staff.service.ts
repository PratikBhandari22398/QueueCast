import "server-only";

import { unwrapFirstRow } from "@/lib/db/postgrest";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import {
  ensureStaffQueueAccess,
  getStaffQueueDetail,
  listStaffAssignedQueues,
  type StaffQueueDetail,
  type StaffQueueSummary,
  type StaffTicketItem,
} from "@/services/staff-queries.service";
import { mapQueueRpcError } from "@/services/ticket.service";
import type { QueueRow, QueueTicketRow } from "@/types";

export {
  getStaffQueueDetail,
  listStaffAssignedQueues,
  type StaffQueueDetail,
  type StaffQueueSummary,
  type StaffTicketItem,
};

const HTTP_SERVER_ERROR = 500;

/**
 * Atomically calls the earliest waiting student in FIFO order for a staff-assigned queue.
 */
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

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new AppError(
      "Call next operation returned an invalid response.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }
  const record = data as Record<string, unknown>;
  const queue = record.queue as QueueRow | undefined;
  const ticket = record.ticket as QueueTicketRow | undefined;
  if (!queue || !ticket) {
    throw new AppError(
      "Call next operation returned an invalid response.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  return { queue, ticket };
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
    throw new AppError("Failed to look up ticket.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }
  if (!ticket) {
    throw new AppError("Ticket not found.", 404, "NOT_FOUND");
  }

  await ensureStaffQueueAccess(staffId, ticket.queue_id);
  return ticket.queue_id;
}

async function executeStaffTicketRpc(params: {
  staffId: string;
  ticketId: string;
  rpcName: "complete_ticket_atomic" | "skip_ticket_atomic";
  emptyResultMessage: string;
}): Promise<QueueTicketRow> {
  await resolveTicketQueueAndVerifyStaff(params.staffId, params.ticketId);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc(params.rpcName, {
    p_ticket_id: params.ticketId,
  });

  if (error || !data) {
    throw mapQueueRpcError(error);
  }

  const ticket = unwrapFirstRow(data as QueueTicketRow | QueueTicketRow[]);
  if (!ticket) {
    throw new AppError(params.emptyResultMessage, HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }
  return ticket;
}

/**
 * Transitions a currently called ticket in a staff-assigned queue to `completed`.
 */
export async function completeTicketForStaff(params: {
  staffId: string;
  ticketId: string;
}): Promise<QueueTicketRow> {
  return executeStaffTicketRpc({
    ...params,
    rpcName: "complete_ticket_atomic",
    emptyResultMessage: "Complete operation did not return a ticket record.",
  });
}

/**
 * Marks a currently called absent student's ticket as `skipped` / No-Show.
 */
export async function skipTicketForStaff(params: {
  staffId: string;
  ticketId: string;
}): Promise<QueueTicketRow> {
  return executeStaffTicketRpc({
    ...params,
    rpcName: "skip_ticket_atomic",
    emptyResultMessage: "Skip operation did not return a ticket record.",
  });
}
