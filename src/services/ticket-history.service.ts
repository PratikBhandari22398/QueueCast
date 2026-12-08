import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import type { TicketStatus } from "@/types";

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

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_SERVER_ERROR = 500;

const CONFLICT_MESSAGE_RULES: ReadonlyArray<{ pattern: string; message: string }> = [
  {
    pattern: "inactive",
    message: "This queue is currently closed and not accepting new tickets.",
  },
  {
    pattern: "no waiting tickets",
    message: "No waiting students remain in this queue.",
  },
  {
    pattern: "currently called",
    message: "Complete or skip the currently called ticket before calling the next student.",
  },
  {
    pattern: "duplicate active ticket",
    message: "You already hold an active ticket in this queue.",
  },
  {
    pattern: "only a currently called ticket",
    message: "Only the currently called ticket can be completed or skipped.",
  },
];

/**
 * Maps PostgreSQL RPC error codes and messages to safe, user-actionable API errors.
 */
export function mapQueueRpcError(error: { code?: string; message?: string } | null): AppError {
  const code = error?.code ?? "";
  const msg = error?.message ?? "";
  const lower = msg.toLowerCase();

  if (code === "28000" || msg.includes("UNAUTHORIZED")) {
    return new AppError("Authentication required.", HTTP_UNAUTHORIZED, "UNAUTHORIZED");
  }
  if (code === "42501" || msg.includes("FORBIDDEN")) {
    return new AppError(
      "You are not permitted to access this queue operation.",
      HTTP_FORBIDDEN,
      "FORBIDDEN"
    );
  }
  if (msg.includes("CONFLICT:") || code === "23514") {
    const matched = CONFLICT_MESSAGE_RULES.find((rule) => lower.includes(rule.pattern));
    return new AppError(
      matched?.message ?? "Queue operation conflicts with current ticket state.",
      HTTP_CONFLICT,
      "CONFLICT"
    );
  }
  if (
    code === "23505" ||
    lower.includes("duplicate") ||
    msg.includes("queue_tickets_one_active_per_student_idx")
  ) {
    return new AppError(
      "You already hold an active ticket in this queue.",
      HTTP_CONFLICT,
      "CONFLICT"
    );
  }
  if (code === "P0002" || msg.includes("NOT_FOUND")) {
    return new AppError("Requested queue or ticket was not found.", HTTP_NOT_FOUND, "NOT_FOUND");
  }

  return new AppError(
    "Unable to process queue ticket request right now.",
    HTTP_SERVER_ERROR,
    "INTERNAL_ERROR"
  );
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const REJOIN_SCAN_LIMIT = 10;

/**
 * Returns paginated ticket history for the owning student hydrated with queue metadata.
 */
export async function getStudentTicketHistory(
  studentId: string,
  page = DEFAULT_PAGE,
  limit = DEFAULT_LIMIT,
  statusFilter?: TicketStatus | "all"
): Promise<{ items: StudentTicketHistoryItem[]; total: number; page: number; limit: number }> {
  const supabase = await createSupabaseServerClient();
  const safePage = Math.max(DEFAULT_PAGE, page);
  const safeLimit = Math.min(MAX_LIMIT, Math.max(1, limit));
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
    throw new AppError("Failed to load ticket history.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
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
 * Lists recent skipped tickets for active queues where the student currently holds no active ticket.
 */
export async function getRejoinableSkippedTickets(
  studentId: string
): Promise<StudentTicketHistoryItem[]> {
  const history = await getStudentTicketHistory(studentId, DEFAULT_PAGE, REJOIN_SCAN_LIMIT);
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

  return skipped.filter((item) => {
    if (
      activeTicketQueueIds.has(item.queueId) ||
      !openQueueIds.has(item.queueId) ||
      seenQueueIds.has(item.queueId)
    ) {
      return false;
    }
    seenQueueIds.add(item.queueId);
    return true;
  });
}
