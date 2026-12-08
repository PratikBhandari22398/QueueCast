import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { hasSupabaseAdminSecret } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";
import type { CreateQueueInput, UpdateQueueInput } from "@/lib/validation/queue";
import { recordAuditEvent } from "@/services/audit.service";
import type { TicketStatus } from "@/types";

export const ADMIN_QUEUE_PROJECTION =
  "id, name, office_name, description, ticket_prefix, is_active, current_ticket_id, current_ticket_code, next_sequence_number, created_at, updated_at" as const;

export const PUBLIC_QUEUE_PROJECTION =
  "id, name, office_name, description, ticket_prefix, is_active, current_ticket_code, updated_at" as const;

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

function isDuplicatePrefixError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "23505" || Boolean(error.message?.toLowerCase().includes("ticket_prefix"));
}

export async function listAdminQueues(): Promise<AdminQueueView[]> {
  const supabase = await createSupabaseServerClient();

  const [queuesRes, assignmentsRes, activeTicketsRes] = await Promise.all([
    supabase
      .from("queues")
      .select(ADMIN_QUEUE_PROJECTION)
      .order("created_at", { ascending: false }),
    supabase.from("staff_assignments").select("queue_id, staff_id"),
    supabase.from("queue_tickets").select("queue_id, status").in("status", ["waiting", "called"]),
  ]);

  if (queuesRes.error) {
    throw new AppError("Failed to retrieve campus queues.", 500, "INTERNAL_ERROR");
  }
  if (assignmentsRes.error) {
    throw new AppError("Failed to load queue staff assignments.", 500, "INTERNAL_ERROR");
  }
  if (activeTicketsRes.error) {
    throw new AppError("Failed to compute live queue ticket counts.", 500, "INTERNAL_ERROR");
  }

  const assignments = assignmentsRes.data ?? [];
  const staffIds = Array.from(new Set(assignments.map((a) => a.staff_id)));

  const staffMap = new Map<string, AssignedStaffMember>();
  if (staffIds.length > 0) {
    const { data: staffProfiles, error: staffError } = await supabase
      .from("profiles")
      .select("id, full_name, college_email")
      .in("id", staffIds);

    if (staffError) {
      throw new AppError("Failed to load assigned staff details.", 500, "INTERNAL_ERROR");
    }

    for (const profile of staffProfiles ?? []) {
      staffMap.set(profile.id, {
        id: profile.id,
        fullName: profile.full_name,
        collegeEmail: profile.college_email,
      });
    }
  }

  const waitingCounts = new Map<string, number>();
  const calledCounts = new Map<string, number>();
  for (const row of activeTicketsRes.data ?? []) {
    if (row.status === "waiting") {
      waitingCounts.set(row.queue_id, (waitingCounts.get(row.queue_id) ?? 0) + 1);
    } else if (row.status === "called") {
      calledCounts.set(row.queue_id, (calledCounts.get(row.queue_id) ?? 0) + 1);
    }
  }

  const staffByQueue = new Map<string, AssignedStaffMember[]>();
  for (const assignment of assignments) {
    const member = staffMap.get(assignment.staff_id);
    if (!member) continue;
    const list = staffByQueue.get(assignment.queue_id) ?? [];
    list.push(member);
    staffByQueue.set(assignment.queue_id, list);
  }

  return (queuesRes.data ?? []).map((queue) => ({
    id: queue.id,
    name: queue.name,
    officeName: queue.office_name,
    description: queue.description,
    ticketPrefix: queue.ticket_prefix,
    isActive: queue.is_active,
    currentTicketCode: queue.current_ticket_code,
    waitingCount: waitingCounts.get(queue.id) ?? 0,
    calledCount: calledCounts.get(queue.id) ?? 0,
    assignedStaff: staffByQueue.get(queue.id) ?? [],
    createdAt: queue.created_at,
    updatedAt: queue.updated_at,
  }));
}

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
    .select(ADMIN_QUEUE_PROJECTION)
    .single();

  if (error || !created) {
    if (isDuplicatePrefixError(error)) {
      throw new AppError(
        `Ticket prefix "${params.input.ticketPrefix}" is already used by another queue.`,
        409,
        "CONFLICT"
      );
    }
    throw new AppError("Unable to create queue.", 500, "INTERNAL_ERROR");
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: "queue_created",
    targetType: "queue",
    targetId: created.id,
    metadata: {
      ticket_prefix: created.ticket_prefix,
      is_active: created.is_active,
    },
  });

  return {
    id: created.id,
    name: created.name,
    officeName: created.office_name,
    description: created.description,
    ticketPrefix: created.ticket_prefix,
    isActive: created.is_active,
    currentTicketCode: created.current_ticket_code,
    waitingCount: 0,
    calledCount: 0,
    assignedStaff: [],
    createdAt: created.created_at,
    updatedAt: created.updated_at,
  };
}

export async function updateQueue(params: {
  adminId: string;
  queueId: string;
  input: UpdateQueueInput;
}): Promise<AdminQueueView> {
  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("queues")
    .select(ADMIN_QUEUE_PROJECTION)
    .eq("id", params.queueId)
    .maybeSingle();

  if (fetchError) {
    throw new AppError("Failed to look up queue.", 500, "INTERNAL_ERROR");
  }
  if (!existing) {
    throw new AppError("Queue not found.", 404, "NOT_FOUND");
  }

  const updatePayload: {
    name?: string;
    office_name?: string;
    description?: string | null;
    ticket_prefix?: string;
    is_active?: boolean;
  } = {};

  if (params.input.name !== undefined) updatePayload.name = params.input.name;
  if (params.input.officeName !== undefined) updatePayload.office_name = params.input.officeName;
  if (params.input.description !== undefined) updatePayload.description = params.input.description;
  if (params.input.ticketPrefix !== undefined)
    updatePayload.ticket_prefix = params.input.ticketPrefix;
  if (params.input.isActive !== undefined) updatePayload.is_active = params.input.isActive;

  const { data: updated, error: updateError } = await supabase
    .from("queues")
    .update(updatePayload)
    .eq("id", params.queueId)
    .select(ADMIN_QUEUE_PROJECTION)
    .single();

  if (updateError || !updated) {
    if (isDuplicatePrefixError(updateError)) {
      throw new AppError(
        `Ticket prefix "${params.input.ticketPrefix}" is already used by another queue.`,
        409,
        "CONFLICT"
      );
    }
    throw new AppError("Unable to update queue.", 500, "INTERNAL_ERROR");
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
    metadata: {
      is_active: updated.is_active,
      ticket_prefix: updated.ticket_prefix,
    },
  });

  const allQueues = await listAdminQueues();
  const refreshed = allQueues.find((q) => q.id === updated.id);
  if (refreshed) {
    return refreshed;
  }

  return {
    id: updated.id,
    name: updated.name,
    officeName: updated.office_name,
    description: updated.description,
    ticketPrefix: updated.ticket_prefix,
    isActive: updated.is_active,
    currentTicketCode: updated.current_ticket_code,
    waitingCount: 0,
    calledCount: 0,
    assignedStaff: [],
    createdAt: updated.created_at,
    updatedAt: updated.updated_at,
  };
}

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

export async function listEligibleStaffMembers(): Promise<AssignedStaffMember[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, college_email")
    .eq("role", "staff")
    .order("full_name", { ascending: true });

  if (error) {
    throw new AppError("Failed to retrieve eligible staff members.", 500, "INTERNAL_ERROR");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    collegeEmail: row.college_email,
  }));
}

export async function assignStaffToQueue(params: {
  adminId: string;
  queueId: string;
  staffId: string;
}): Promise<{ assignmentId: string; queueId: string; staff: AssignedStaffMember }> {
  const supabase = await createSupabaseServerClient();

  const [queueRes, staffRes] = await Promise.all([
    supabase.from("queues").select("id").eq("id", params.queueId).maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, college_email, role")
      .eq("id", params.staffId)
      .maybeSingle(),
  ]);

  if (queueRes.error) {
    throw new AppError("Failed to verify queue.", 500, "INTERNAL_ERROR");
  }
  if (!queueRes.data) {
    throw new AppError("Queue not found.", 404, "NOT_FOUND");
  }

  if (staffRes.error) {
    throw new AppError("Failed to verify staff profile.", 500, "INTERNAL_ERROR");
  }
  if (!staffRes.data) {
    throw new AppError("Staff user not found.", 404, "NOT_FOUND");
  }
  if (staffRes.data.role !== "staff") {
    throw new AppError(
      "Only users with the Office Staff role can be assigned to a queue.",
      422,
      "VALIDATION_ERROR"
    );
  }

  const { data: inserted, error: insertError } = await supabase
    .from("staff_assignments")
    .insert({
      queue_id: params.queueId,
      staff_id: params.staffId,
      assigned_by: params.adminId,
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    if (insertError?.code === "23505") {
      throw new AppError("This staff member is already assigned to this queue.", 409, "CONFLICT");
    }
    throw new AppError("Unable to assign staff member to queue.", 500, "INTERNAL_ERROR");
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: "staff_assigned",
    targetType: "staff_assignment",
    targetId: inserted.id,
    metadata: {
      queue_id: params.queueId,
      staff_id: params.staffId,
    },
  });

  return {
    assignmentId: inserted.id,
    queueId: params.queueId,
    staff: {
      id: staffRes.data.id,
      fullName: staffRes.data.full_name,
      collegeEmail: staffRes.data.college_email,
    },
  };
}

export async function unassignStaffFromQueue(params: {
  adminId: string;
  queueId: string;
  staffId: string;
}): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("staff_assignments")
    .select("id")
    .eq("queue_id", params.queueId)
    .eq("staff_id", params.staffId)
    .maybeSingle();

  if (fetchErr) {
    throw new AppError("Failed to inspect staff assignment.", 500, "INTERNAL_ERROR");
  }
  if (!existing) {
    throw new AppError("Staff assignment not found for this queue.", 404, "NOT_FOUND");
  }

  const { error: deleteErr } = await supabase
    .from("staff_assignments")
    .delete()
    .eq("id", existing.id);

  if (deleteErr) {
    throw new AppError("Unable to remove staff assignment.", 500, "INTERNAL_ERROR");
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: "staff_unassigned",
    targetType: "staff_assignment",
    targetId: existing.id,
    metadata: {
      queue_id: params.queueId,
      staff_id: params.staffId,
    },
  });
}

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
    throw new AppError("Failed to retrieve active campus queues.", 500, "INTERNAL_ERROR");
  }
  if (ownTicketsRes.error) {
    throw new AppError("Failed to retrieve your active tickets.", 500, "INTERNAL_ERROR");
  }

  const activeQueues = queuesRes.data ?? [];
  const ownTicketsByQueue = new Map(
    (ownTicketsRes.data ?? []).map((t) => [
      t.queue_id,
      { id: t.id, ticketCode: t.ticket_code, status: t.status },
    ])
  );

  // Aggregate waiting counts strictly as non-PII integers without exposing other students' tickets.
  const waitingCountByQueue = new Map<string, number>();
  if (hasSupabaseAdminSecret() && activeQueues.length > 0) {
    const adminClient = createSupabaseServiceRoleClient();
    const { data: waitingRows, error: waitingErr } = await adminClient
      .from("queue_tickets")
      .select("queue_id")
      .in(
        "queue_id",
        activeQueues.map((q) => q.id)
      )
      .eq("status", "waiting");

    if (!waitingErr) {
      for (const q of activeQueues) {
        waitingCountByQueue.set(q.id, 0);
      }
      for (const row of waitingRows ?? []) {
        waitingCountByQueue.set(row.queue_id, (waitingCountByQueue.get(row.queue_id) ?? 0) + 1);
      }
    }
  } else if ((ownTicketsRes.data ?? []).length > 0) {
    // When SUPABASE_SECRET_KEY is absent, still compute exact total_waiting via SECURITY DEFINER RPC
    // for any queue where this student holds an active ticket.
    const metricsResults = await Promise.all(
      (ownTicketsRes.data ?? []).map((t) =>
        supabase.rpc("get_ticket_position_metrics", { p_ticket_id: t.id })
      )
    );
    for (const result of metricsResults) {
      const metric = Array.isArray(result.data) ? result.data[0] : null;
      if (metric) {
        waitingCountByQueue.set(metric.queue_id, Number(metric.total_waiting));
      }
    }
  }

  return activeQueues.map((queue) => ({
    id: queue.id,
    name: queue.name,
    officeName: queue.office_name,
    description: queue.description,
    ticketPrefix: queue.ticket_prefix,
    isActive: queue.is_active,
    currentTicketCode: queue.current_ticket_code,
    totalWaiting: waitingCountByQueue.has(queue.id)
      ? (waitingCountByQueue.get(queue.id) ?? null)
      : null,
    myActiveTicket: ownTicketsByQueue.get(queue.id) ?? null,
    updatedAt: queue.updated_at,
  }));
}
