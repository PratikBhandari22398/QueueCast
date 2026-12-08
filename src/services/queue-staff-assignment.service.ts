import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditEvent } from "@/services/audit.service";
import type { AssignedStaffMember } from "@/services/queue-types";

const HTTP_CONFLICT = 409;
const HTTP_NOT_FOUND = 404;
const HTTP_UNPROCESSABLE = 422;
const HTTP_SERVER_ERROR = 500;

/**
 * Returns all Office Staff accounts ordered alphabetically for queue assignment menus.
 */
export async function listEligibleStaffMembers(): Promise<AssignedStaffMember[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, college_email")
    .eq("role", "staff")
    .order("full_name", { ascending: true });

  if (error) {
    throw new AppError(
      "Failed to retrieve eligible staff members.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    collegeEmail: row.college_email,
  }));
}

/**
 * Assigns an eligible Office Staff member to manage a specific campus queue.
 */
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

  if (queueRes.error || staffRes.error) {
    throw new AppError(
      "Failed to verify queue or staff profile.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }
  if (!queueRes.data) {
    throw new AppError("Queue not found.", HTTP_NOT_FOUND, "NOT_FOUND");
  }
  if (!staffRes.data) {
    throw new AppError("Staff user not found.", HTTP_NOT_FOUND, "NOT_FOUND");
  }
  if (staffRes.data.role !== "staff") {
    throw new AppError(
      "Only users with the Office Staff role can be assigned to a queue.",
      HTTP_UNPROCESSABLE,
      "VALIDATION_ERROR"
    );
  }

  const { data: inserted, error: insertError } = await supabase
    .from("staff_assignments")
    .insert({ queue_id: params.queueId, staff_id: params.staffId, assigned_by: params.adminId })
    .select("id")
    .single();

  if (insertError || !inserted) {
    if (insertError?.code === "23505") {
      throw new AppError(
        "This staff member is already assigned to this queue.",
        HTTP_CONFLICT,
        "CONFLICT"
      );
    }
    throw new AppError(
      "Unable to assign staff member to queue.",
      HTTP_SERVER_ERROR,
      "INTERNAL_ERROR"
    );
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: "staff_assigned",
    targetType: "staff_assignment",
    targetId: inserted.id,
    metadata: { queue_id: params.queueId, staff_id: params.staffId },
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

/**
 * Unassigns an Office Staff member from a queue and records an audit trail entry.
 */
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
    throw new AppError("Failed to inspect staff assignment.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }
  if (!existing) {
    throw new AppError("Staff assignment not found for this queue.", HTTP_NOT_FOUND, "NOT_FOUND");
  }

  const { error: deleteErr } = await supabase
    .from("staff_assignments")
    .delete()
    .eq("id", existing.id);
  if (deleteErr) {
    throw new AppError("Unable to remove staff assignment.", HTTP_SERVER_ERROR, "INTERNAL_ERROR");
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: "staff_unassigned",
    targetType: "staff_assignment",
    targetId: existing.id,
    metadata: { queue_id: params.queueId, staff_id: params.staffId },
  });
}
