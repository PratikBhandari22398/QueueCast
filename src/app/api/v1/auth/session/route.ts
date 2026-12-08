import { handleApiError, okResponse } from "@/lib/api/response";
import { getServerSessionContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const session = await getServerSessionContext();
    if (!session) {
      throw new AppError("Authentication required.", 401, "UNAUTHORIZED");
    }

    return okResponse(
      {
        user: {
          id: session.profile.id,
          fullName: session.profile.full_name,
          collegeEmail: session.profile.college_email,
          role: session.profile.role,
          approvalStatus: session.profile.approval_status,
        },
      },
      "Authenticated session verified.",
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}
