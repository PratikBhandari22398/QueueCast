import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { setQueueActiveState } from "@/services/queue.service";

const ADMIN_QUEUE_RATE_LIMIT = 60;
const ADMIN_QUEUE_WINDOW_MS = 60 * 1000;

export async function POST(_request: Request, context: { params: Promise<{ queueId: string }> }) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(
      `admin:queue:toggle:${admin.profile.id}`,
      ADMIN_QUEUE_RATE_LIMIT,
      ADMIN_QUEUE_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many queue status changes. Please retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { queueId } = await context.params;
    const validQueueId = uuidParamSchema.parse(queueId);

    const queue = await setQueueActiveState({
      adminId: admin.profile.id,
      queueId: validQueueId,
      isActive: false,
    });

    return okResponse({ queue }, "Queue deactivated successfully.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
