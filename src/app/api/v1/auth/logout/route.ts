import { handleApiError, okResponse } from "@/lib/api/response";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditEvent } from "@/services/audit.service";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      throw new AppError("Unable to sign out right now. Please try again.", 500, "INTERNAL_ERROR");
    }

    if (user) {
      await recordAuditEvent({
        actorId: user.id,
        action: "user_logged_out",
        targetType: "profile",
        targetId: user.id,
      });
    }

    return okResponse({ signedOut: true }, "Signed out successfully.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
