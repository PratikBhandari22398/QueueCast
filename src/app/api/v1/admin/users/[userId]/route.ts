import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { updateUserRoleSchema } from "@/lib/validation/admin-users";
import { uuidParamSchema } from "@/lib/validation/auth";
import { updateManagedUserRole } from "@/services/user-admin.service";

const ADMIN_ROLE_RATE_LIMIT = 30;
const ADMIN_ROLE_WINDOW_MS = 60 * 1000;

export async function PATCH(request: Request, context: { params: Promise<{ userId: string }> }) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(
      `admin:users:role:${admin.profile.id}`,
      ADMIN_ROLE_RATE_LIMIT,
      ADMIN_ROLE_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many role updates. Retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { userId } = await context.params;
    const validUserId = uuidParamSchema.parse(userId);
    const body = await parseJsonBody(request);
    const parsed = updateUserRoleSchema.parse(body);

    const user = await updateManagedUserRole({
      adminId: admin.profile.id,
      targetUserId: validUserId,
      nextRole: parsed.role,
    });

    return okResponse({ user }, `User role updated to ${user.role}.`, 200);
  } catch (error) {
    return handleApiError(error);
  }
}
