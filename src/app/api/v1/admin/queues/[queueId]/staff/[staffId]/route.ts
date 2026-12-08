import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { unassignStaffFromQueue } from "@/services/queue.service";

const ADMIN_ASSIGN_RATE_LIMIT = 60;
const ADMIN_ASSIGN_WINDOW_MS = 60 * 1000;

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ queueId: string; staffId: string }> }
) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(
      `admin:staff:assign:${admin.profile.id}`,
      ADMIN_ASSIGN_RATE_LIMIT,
      ADMIN_ASSIGN_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many staff assignment updates. Retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { queueId, staffId } = await context.params;
    const validQueueId = uuidParamSchema.parse(queueId);
    const validStaffId = uuidParamSchema.parse(staffId);

    await unassignStaffFromQueue({
      adminId: admin.profile.id,
      queueId: validQueueId,
      staffId: validStaffId,
    });

    return okResponse({ unassigned: true }, "Staff member unassigned from queue.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
