import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditEvent } from "@/services/audit.service";
import type { ApprovalStatus, StudentVerificationRow } from "@/types";

export interface VerificationListItem {
  id: string;
  student_id: string;
  student_id_number: string;
  department: string | null;
  decision: ApprovalStatus;
  reviewed_by: string | null;
  rejection_reason: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  student: {
    id: string;
    full_name: string;
    college_email: string;
    approval_status: ApprovalStatus;
  };
}

export async function listStudentVerifications(
  statusFilter?: ApprovalStatus | "all",
  page = 1,
  limit = 20
): Promise<{ items: VerificationListItem[]; total: number; page: number; limit: number }> {
  const supabase = await createSupabaseServerClient();
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const from = (safePage - 1) * safeLimit;
  const to = from + safeLimit - 1;

  let query = supabase
    .from("student_verifications")
    .select("*", { count: "exact" })
    .order("submitted_at", { ascending: true })
    .range(from, to);

  if (statusFilter && statusFilter !== "all") {
    query = query.eq("decision", statusFilter);
  }

  const { data: verifications, count, error } = await query;
  if (error) {
    throw new AppError("Failed to retrieve student verifications.", 500, "INTERNAL_ERROR");
  }

  const rows = verifications ?? [];
  if (rows.length === 0) {
    return { items: [], total: count ?? 0, page: safePage, limit: safeLimit };
  }

  const studentIds = rows.map((r) => r.student_id);
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name, college_email, approval_status")
    .in("id", studentIds);

  if (profilesError) {
    throw new AppError("Failed to load student profile records.", 500, "INTERNAL_ERROR");
  }

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const items: VerificationListItem[] = rows.map((row) => {
    const profile = profileMap.get(row.student_id);
    return {
      ...row,
      student: profile ?? {
        id: row.student_id,
        full_name: "Unknown Student",
        college_email: "",
        approval_status: row.decision,
      },
    };
  });

  return {
    items,
    total: count ?? items.length,
    page: safePage,
    limit: safeLimit,
  };
}

export async function reviewStudentVerification(params: {
  adminId: string;
  studentUserId: string;
  decision: "approved" | "rejected";
  rejectionReason?: string;
}): Promise<StudentVerificationRow> {
  if (params.adminId === params.studentUserId) {
    throw new AppError(
      "Administrators cannot approve or reject their own verification.",
      403,
      "FORBIDDEN"
    );
  }

  const supabase = await createSupabaseServerClient();

  const { data: targetProfile, error: targetErr } = await supabase
    .from("profiles")
    .select("id, role, approval_status")
    .eq("id", params.studentUserId)
    .maybeSingle();

  if (targetErr || !targetProfile) {
    throw new AppError("Student account not found.", 404, "NOT_FOUND");
  }

  if (targetProfile.role !== "student") {
    throw new AppError("Only student accounts can undergo student verification.", 409, "CONFLICT");
  }

  const { data: existingVerification, error: verFetchErr } = await supabase
    .from("student_verifications")
    .select("*")
    .eq("student_id", params.studentUserId)
    .maybeSingle();

  if (verFetchErr || !existingVerification) {
    throw new AppError("Student verification record not found.", 404, "NOT_FOUND");
  }

  if (
    existingVerification.decision === params.decision &&
    targetProfile.approval_status === params.decision
  ) {
    throw new AppError(
      `Student verification is already marked ${params.decision}.`,
      409,
      "CONFLICT"
    );
  }

  const nowIso = new Date().toISOString();

  const { data: updatedVerification, error: verUpdateErr } = await supabase
    .from("student_verifications")
    .update({
      decision: params.decision,
      reviewed_by: params.adminId,
      reviewed_at: nowIso,
      rejection_reason: params.decision === "rejected" ? (params.rejectionReason ?? null) : null,
    })
    .eq("id", existingVerification.id)
    .select()
    .single();

  if (verUpdateErr || !updatedVerification) {
    throw new AppError("Failed to update verification decision.", 500, "INTERNAL_ERROR");
  }

  const { error: profileUpdateErr } = await supabase
    .from("profiles")
    .update({ approval_status: params.decision })
    .eq("id", params.studentUserId);

  if (profileUpdateErr) {
    // Compensating rollback so verification decision and profile approval_status do not diverge.
    await supabase
      .from("student_verifications")
      .update({
        decision: existingVerification.decision,
        reviewed_by: existingVerification.reviewed_by,
        reviewed_at: existingVerification.reviewed_at,
        rejection_reason: existingVerification.rejection_reason,
      })
      .eq("id", existingVerification.id);

    throw new AppError("Failed to synchronize student approval status.", 500, "INTERNAL_ERROR");
  }

  await recordAuditEvent({
    actorId: params.adminId,
    action: params.decision === "approved" ? "student_approved" : "student_rejected",
    targetType: "student_verification",
    targetId: updatedVerification.id,
    metadata: {
      student_id: params.studentUserId,
      previous_decision: existingVerification.decision,
      new_decision: params.decision,
      has_rejection_reason: Boolean(params.rejectionReason),
    },
  });

  return updatedVerification;
}
