import { handleApiError, okResponse } from "@/lib/api/response";
import { requireStudent } from "@/lib/auth/rbac";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const session = await requireStudent();
    const supabase = await createSupabaseServerClient();

    const { data: verification, error } = await supabase
      .from("student_verifications")
      .select(
        "id, student_id, student_id_number, department, decision, rejection_reason, submitted_at, reviewed_at"
      )
      .eq("student_id", session.profile.id)
      .maybeSingle();

    if (error) {
      throw new AppError("Failed to fetch verification status.", 500, "INTERNAL_ERROR");
    }

    if (!verification) {
      throw new AppError("Student verification record not found.", 404, "NOT_FOUND");
    }

    return okResponse({ verification }, "Verification status retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
