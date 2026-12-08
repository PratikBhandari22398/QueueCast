import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { hasSupabaseAdminSecret } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";
import { PUBLIC_QUEUE_PROJECTION, type StudentQueueView } from "@/services/queue-types";

export {
  createQueue,
  listAdminQueues,
  setQueueActiveState,
  updateQueue,
} from "@/services/queue-admin.service";
export {
  assignStaffToQueue,
  listEligibleStaffMembers,
  unassignStaffFromQueue,
} from "@/services/queue-staff-assignment.service";
export {
  PUBLIC_QUEUE_PROJECTION,
  type AdminQueueView,
  type AssignedStaffMember,
  type StudentQueueView,
} from "@/services/queue-types";

const HTTP_SERVER_ERROR = 500;

async function computeWaitingCounts(
  queueIds: string[],
  ownTickets: Array<{ id: string; queue_id: string }>
): Promise<Map<string, number>> {
  const waitingCountByQueue = new Map<string, number>();
  if (queueIds.length === 0) {
    return waitingCountByQueue;
  }

  if (hasSupabaseAdminSecret()) {
    const adminClient = createSupabaseServiceRoleClient();
    const { data: waitingRows, error: waitingErr } = await adminClient
      .from("queue_tickets")
      .select("queue_id")
      .in("queue_id", queueIds)
      .eq("status", "waiting");

    if (!waitingErr) {
      for (const id of queueIds) {
        waitingCountByQueue.set(id, 0);
      }
      for (const row of waitingRows ?? []) {
        waitingCountByQueue.set(row.queue_id, (waitingCountByQueue.get(row.queue_id) ?? 0) + 1);
      }
    }
    return waitingCountByQueue;
  }

  if (ownTickets.length === 0) {
    return waitingCountByQueue;
  }

  const supabase = await createSupabaseServerClient();
  const metricsResults = await Promise.all(
    ownTickets.map((ticket) =>
      supabase.rpc("get_ticket_position_metrics", { p_ticket_id: ticket.id })
    )
  );
  for (const result of metricsResults) {
    const metric = Array.isArray(result.data) ? result.data[0] : null;
    if (metric) {
      waitingCountByQueue.set(metric.queue_id, Number(metric.total_waiting));
    }
  }
  return waitingCountByQueue;
}

/**
 * Lists all currently active campus queues with non-PII waiting counts and student's own active ticket.
 */
export async function listActiveQueuesForApprovedStudent(
  studentId: string
): Promise<StudentQueueView[]> {
  const supabase = await createSupabaseServerClient();

  const [queuesRes, ownTicketsRes] = await Promise.all([
    supabase
      .from("queues")
      .select(PUBLIC_QUEUE_PROJECTION)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("queue_tickets")
      .select("id, queue_id, ticket_code, status")
      .eq("student_id", studentId)
      .in("status", ["waiting", "called"]),
  ]);

  if (queuesRes.error) {
    throw new AppError(
      "Failed to retrieve active campus queues.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }
  if (ownTicketsRes.error) {
    throw new AppError(
      "Failed to retrieve your active tickets.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  const activeQueues = queuesRes.data ?? [];
  const ownTickets = ownTicketsRes.data ?? [];
  const ownTicketsByQueue = new Map(
    ownTickets.map((t) => [t.queue_id, { id: t.id, ticketCode: t.ticket_code, status: t.status }])
  );
  const waitingCountByQueue = await computeWaitingCounts(
    activeQueues.map((q) => q.id),
    ownTickets
  );

  return activeQueues.map((queue) => ({
    id: queue.id,
    name: queue.name,
    officeName: queue.office_name,
    description: queue.description,
    ticketPrefix: queue.ticket_prefix,
    isActive: queue.is_active,
    currentTicketCode: queue.current_ticket_code,
    totalWaiting: waitingCountByQueue.get(queue.id) ?? null,
    myActiveTicket: ownTicketsByQueue.get(queue.id) ?? null,
    updatedAt: queue.updated_at,
  }));
}
