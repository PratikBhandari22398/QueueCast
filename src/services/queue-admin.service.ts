import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import type { CreateQueueInput, UpdateQueueInput } from "@/lib/validation/queue";
import { recordAuditEvent } from "@/services/audit.service";
import {
  ADMIN_QUEUE_SELECT,
  type AdminQueueView,
  type AssignedStaffMember,
} from "@/services/queue-types";
import type { QueueRow } from "@/types";

const HTTP_CONFLICT = 409;
const HTTP_NOT_FOUND = 404;
const HTTP_SERVER_ERROR = 500;

function isDuplicatePrefixError(error: { code?: string; message?: string } | null): boolean {
  if (!error) {
    return false;
  }
  return error.code === "23505" || Boolean(error.message?.toLowerCase().includes("ticket_prefix"));
}

function toBaseAdminQueueView(
  queue: Pick<
    QueueRow,
    | "id"
    | "name"
    | "office_name"
    | "description"
    | "ticket_prefix"
    | "is_active"
    | "current_ticket_code"
    | "created_at"
    | "updated_at"
  >,
  waitingCount = 0,
  calledCount = 0,
  assignedStaff: AssignedStaffMember[] = []
): AdminQueueView {
  return {
    id: queue.id,
    name: queue.name,
    officeName: queue.office_name,
    description: queue.description,
    ticketPrefix: queue.ticket_prefix,
    isActive: queue.is_active,
    currentTicketCode: queue.current_ticket_code,
    waitingCount,
    calledCount,
    assignedStaff,
    createdAt: queue.created_at,
    updatedAt: queue.updated_at,
  };
}

async function fetchAssignedStaffMap(
  staffIds: string[]
): Promise<Map<string, AssignedStaffMember>> {
  const staffMap = new Map<string, AssignedStaffMember>();
  if (staffIds.length === 0) {
    return staffMap;
  }

  const supabase = await createSupabaseServerClient();
  const { data: staffProfiles, error } = await supabase
    .from("profiles")
    .select("id, full_name, college_email")
    .in("id", staffIds);

  if (error) {
    throw new AppError(
      "Failed to load assigned staff details.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  for (const profile of staffProfiles ?? []) {
    staffMap.set(profile.id, {
      id: profile.id,
      fullName: profile.full_name,
      collegeEmail: profile.college_email,
    });
  }
  return staffMap;
}

function aggregateTicketCounts(rows: Array<{ queue_id: string; status: string }>): {
  waitingCounts: Map<string, number>;
  calledCounts: Map<string, number>;
} {
  const waitingCounts = new Map<string, number>();
  const calledCounts = new Map<string, number>();
  for (const row of rows) {
    if (row.status === "waiting") {
      waitingCounts.set(row.queue_id, (waitingCounts.get(row.queue_id) ?? 0) + 1);
    } else if (row.status === "called") {
      calledCounts.set(row.queue_id, (calledCounts.get(row.queue_id) ?? 0) + 1);
    }
  }
  return { waitingCounts, calledCounts };
}

/**
 * Lists all configured campus queues with active counts and assigned staff for Administrators.
 */
export async function listAdminQueues(): Promise<AdminQueueView[]> {
  const supabase = await createSupabaseServerClient();
  const [queuesRes, assignmentsRes, activeTicketsRes] = await Promise.all([
    supabase.from("queues").select(ADMIN_QUEUE_SELECT).order("created_at", { ascending: false }),
    supabase.from("staff_assignments").select("queue_id, staff_id"),
    supabase.from("queue_tickets").select("queue_id, status").in("status", ["waiting", "called"]),
  ]);

  if (queuesRes.error || assignmentsRes.error || activeTicketsRes.error) {
    throw new AppError("Failed to retrieve campus queues.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }

  const assignments = assignmentsRes.data ?? [];
  const staffIds = Array.from(new Set(assignments.map((a) => a.staff_id)));
  const staffMap = await fetchAssignedStaffMap(staffIds);
  const { waitingCounts, calledCounts } = aggregateTicketCounts(activeTicketsRes.data ?? []);

  const staffByQueue = new Map<string, AssignedStaffMember[]>();
  for (const assignment of assignments) {
    const member = staffMap.get(assignment.staff_id);
    if (!member) {
      continue;
    }
    const list = staffByQueue.get(assignment.queue_id) ?? [];
    list.push(member);
    staffByQueue.set(assignment.queue_id, list);
  }

  return (queuesRes.data ?? []).map((queue) =>
    toBaseAdminQueueView(
      queue,
      waitingCounts.get(queue.id) ?? 0,
      calledCounts.get(queue.id) ?? 0,
      staffByQueue.get(queue.id) ?? []
    )
  );
}

/**
 * Creates a new administrative campus queue and records an audit event.
 */
export async function createQueue(params: {
  adminId: string;
  input: CreateQueueInput;
}): Promise<AdminQueueView> {
  const supabase = await createSupabaseServerClient();
  const { data: created, error } = await supabase
    .from("queues")
    .insert({
      name: params.input.name,
      office_name: params.input.officeName,
      description: params.input.description,
      ticket_prefix: params.input.ticketPrefix,
      is_active: params.input.isActive,
      created_by: params.adminId,
    })
    .select(ADMIN_QUEUE_SELECT)
    .single();

  if (error || !created) {
    if (isDuplicatePrefixError(error)) {
      throw new AppError(
        `Ticket prefix "${params.input.ticketPrefix}" is already used by another queue.`,
        HTTP_CONFLICT,
        "CONFLICT"
      );
    }
    throw new AppError("Unable to create queue.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: "queue_created",
    targetType: "queue",
    targetId: created.id,
    metadata: { ticket_prefix: created.ticket_prefix, is_active: created.is_active },
  });

  return toBaseAdminQueueView(created);
}

function buildQueueUpdatePayload(input: UpdateQueueInput): {
  name?: string;
  office_name?: string;
  description?: string | null;
  ticket_prefix?: string;
  is_active?: boolean;
} {
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.officeName !== undefined ? { office_name: input.officeName } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.ticketPrefix !== undefined ? { ticket_prefix: input.ticketPrefix } : {}),
    ...(input.isActive !== undefined ? { is_active: input.isActive } : {}),
  };
}

/**
 * Updates queue configuration or active state and logs the corresponding audit action.
 */
export async function updateQueue(params: {
  adminId: string;
  queueId: string;
  input: UpdateQueueInput;
}): Promise<AdminQueueView> {
  const supabase = await createSupabaseServerClient();
  const { data: existing, error: fetchError } = await supabase
    .from("queues")
    .select(ADMIN_QUEUE_SELECT)
    .eq("id", params.queueId)
    .maybeSingle();

  if (fetchError) {
    throw new AppError("Failed to look up queue.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }
  if (!existing) {
    throw new AppError("Queue not found.", HTTP_NOT_FOUND, "NOT_FOUND");
  }

  const { data: updated, error: updateError } = await supabase
    .from("queues")
    .update(buildQueueUpdatePayload(params.input))
    .eq("id", params.queueId)
    .select(ADMIN_QUEUE_SELECT)
    .single();

  if (updateError || !updated) {
    if (isDuplicatePrefixError(updateError)) {
      throw new AppError(
        `Ticket prefix "${params.input.ticketPrefix}" is already used by another queue.`,
        HTTP_CONFLICT,
        "CONFLICT"
      );
    }
    throw new AppError("Unable to update queue.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }

  let auditAction = "queue_updated";
  if (params.input.isActive !== undefined && params.input.isActive !== existing.is_active) {
    auditAction = params.input.isActive ? "queue_activated" : "queue_deactivated";
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: auditAction,
    targetType: "queue",
    targetId: updated.id,
    metadata: { is_active: updated.is_active, ticket_prefix: updated.ticket_prefix },
  });

  const allQueues = await listAdminQueues();
  return allQueues.find((q) => q.id === updated.id) ?? toBaseAdminQueueView(updated);
}

/**
 * Locks or unlocks a campus queue by updating its `is_active` state.
 */
export async function setQueueActiveState(params: {
  adminId: string;
  queueId: string;
  isActive: boolean;
}): Promise<AdminQueueView> {
  return updateQueue({
    adminId: params.adminId,
    queueId: params.queueId,
    input: { isActive: params.isActive },
  });
}
