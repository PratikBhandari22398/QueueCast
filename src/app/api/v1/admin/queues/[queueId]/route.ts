import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { updateQueueSchema } from "@/lib/validation/queue";
import { updateQueue } from "@/services/queue.service";

const ADMIN_QUEUE_RATE_LIMIT = 60;
const ADMIN_QUEUE_WINDOW_MS = 60 * 1000;

export async function PATCH(request: Request, context: { params: Promise<{ queueId: string }> }) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(
      `admin:queue:update:${admin.profile.id}`,
      ADMIN_QUEUE_RATE_LIMIT,
      ADMIN_QUEUE_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many queue operations. Please retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { queueId } = await context.params;
    const validQueueId = uuidParamSchema.parse(queueId);

    const body = await parseJsonBody(request);
    const parsed = updateQueueSchema.parse(body);

    const queue = await updateQueue({
      adminId: admin.profile.id,
      queueId: validQueueId,
      input: parsed,
    });

    return okResponse({ queue }, "Queue updated successfully.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
