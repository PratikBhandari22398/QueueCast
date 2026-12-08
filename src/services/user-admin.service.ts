import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditEvent } from "@/services/audit.service";
import type { ApprovalStatus, UserRole } from "@/types";

export interface AdminUserListItem {
  id: string;
  fullName: string;
  collegeEmail: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  createdAt: string;
}

export async function listManagedUsers(params: {
  roleFilter?: UserRole | "all";
  page?: number;
  limit?: number;
}): Promise<{ items: AdminUserListItem[]; total: number; page: number; limit: number }> {
  const supabase = await createSupabaseServerClient();
  const safePage = Math.max(1, params.page ?? 1);
  const safeLimit = Math.min(50, Math.max(1, params.limit ?? 20));
  const from = (safePage - 1) * safeLimit;
  const to = from + safeLimit - 1;

  let query = supabase
    .from("profiles")
    .select("id, full_name, college_email, role, approval_status, created_at", { count: "exact" });

  if (params.roleFilter && params.roleFilter !== "all") {
    query = query.eq("role", params.roleFilter);
  }

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    throw new AppError("Failed to retrieve user directory.", 500, "INTERNAL_ERROR");
  }

  const items: AdminUserListItem[] = (data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    collegeEmail: row.college_email,
    role: row.role,
    approvalStatus: row.approval_status,
    createdAt: row.created_at,
  }));

  return {
    items,
    total: count ?? items.length,
    page: safePage,
    limit: safeLimit,
  };
}

export async function updateManagedUserRole(params: {
  adminId: string;
  targetUserId: string;
  nextRole: "student" | "staff";
}): Promise<AdminUserListItem> {
  if (params.adminId === params.targetUserId) {
    throw new AppError("Administrators cannot modify their own account role.", 403, "FORBIDDEN");
  }

  const supabase = await createSupabaseServerClient();

  const { data: target, error: fetchError } = await supabase
    .from("profiles")
    .select("id, full_name, college_email, role, approval_status, created_at")
    .eq("id", params.targetUserId)
    .maybeSingle();

  if (fetchError) {
    throw new AppError("Failed to load target user profile.", 500, "INTERNAL_ERROR");
  }
  if (!target) {
    throw new AppError("User account not found.", 404, "NOT_FOUND");
  }
  if (target.role === "admin") {
    throw new AppError(
      "Administrator roles cannot be modified from the staff onboarding panel.",
      403,
      "FORBIDDEN"
    );
  }
  if (target.role === params.nextRole) {
    throw new AppError(`User already has the ${params.nextRole} role.`, 409, "CONFLICT");
  }

  const updateFields: { role: "student" | "staff"; approval_status?: ApprovalStatus } = {
    role: params.nextRole,
  };

  if (params.nextRole === "student") {
    // Restore student approval_status from student_verifications so toggling student -> staff -> student
    // cannot launder a pending or rejected verification into an approved student account.
    const { data: verification, error: verError } = await supabase
      .from("student_verifications")
      .select("decision")
      .eq("student_id", params.targetUserId)
      .maybeSingle();

    if (verError) {
      throw new AppError("Failed to verify student verification record.", 500, "INTERNAL_ERROR");
    }
    updateFields.approval_status = verification?.decision ?? "pending";
  }

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update(updateFields)
    .eq("id", params.targetUserId)
    .select("id, full_name, college_email, role, approval_status, created_at")
    .single();

  if (updateError || !updated) {
    throw new AppError("Unable to update user role.", 500, "INTERNAL_ERROR");
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: "user_role_updated",
    targetType: "profile",
    targetId: updated.id,
    metadata: {
      previous_role: target.role,
      new_role: updated.role,
    },
  });

  return {
    id: updated.id,
    fullName: updated.full_name,
    collegeEmail: updated.college_email,
    role: updated.role,
    approvalStatus: updated.approval_status,
    createdAt: updated.created_at,
  };
}
