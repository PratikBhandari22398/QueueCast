import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { createQueueSchema } from "@/lib/validation/queue";
import { createQueue, listAdminQueues } from "@/services/queue.service";

const ADMIN_QUEUE_RATE_LIMIT = 60;
const ADMIN_QUEUE_WINDOW_MS = 60 * 1000;

export async function GET() {
  try {
    await requireAdmin();
    const queues = await listAdminQueues();
    return okResponse({ queues }, "Campus queues retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(
      `admin:queue:create:${admin.profile.id}`,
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

    const body = await parseJsonBody(request);
    const parsed = createQueueSchema.parse(body);

    const queue = await createQueue({
      adminId: admin.profile.id,
      input: parsed,
    });

    return okResponse({ queue }, "Queue created successfully.", 201);
  } catch (error) {
    return handleApiError(error);
  }
}
