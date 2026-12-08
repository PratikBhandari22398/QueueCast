import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { requireStudent } from "@/lib/auth/rbac";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { updateProfileSchema } from "@/lib/validation/auth";

export async function GET() {
  try {
    const session = await requireStudent();
    const supabase = await createSupabaseServerClient();

    const { data: verification, error } = await supabase
      .from("student_verifications")
      .select(
        "id, student_id_number, department, decision, rejection_reason, submitted_at, reviewed_at"
      )
      .eq("student_id", session.profile.id)
      .maybeSingle();

    if (error) {
      throw new AppError("Failed to load verification record.", 500, "INTERNAL_ERROR");
    }

    return okResponse(
      {
        profile: {
          id: session.profile.id,
          fullName: session.profile.full_name,
          collegeEmail: session.profile.college_email,
          role: session.profile.role,
          approvalStatus: session.profile.approval_status,
          createdAt: session.profile.created_at,
        },
        verification,
      },
      "Student profile retrieved.",
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireStudent();
    const body = await parseJsonBody(request);
    const parsed = updateProfileSchema.parse(body);

    const supabase = await createSupabaseServerClient();
    const { data: updated, error } = await supabase
      .from("profiles")
      .update({ full_name: parsed.fullName })
      .eq("id", session.profile.id)
      .select("id, full_name, college_email, role, approval_status, updated_at")
      .single();

    if (error || !updated) {
      throw new AppError("Unable to update profile.", 500, "INTERNAL_ERROR");
    }

    return okResponse(
      {
        profile: {
          id: updated.id,
          fullName: updated.full_name,
          collegeEmail: updated.college_email,
          role: updated.role,
          approvalStatus: updated.approval_status,
          updatedAt: updated.updated_at,
        },
      },
      "Profile updated successfully.",
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}
