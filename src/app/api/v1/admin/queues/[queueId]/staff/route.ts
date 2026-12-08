import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { assignStaffSchema } from "@/lib/validation/queue";
import { assignStaffToQueue } from "@/services/queue.service";

const ADMIN_ASSIGN_RATE_LIMIT = 60;
const ADMIN_ASSIGN_WINDOW_MS = 60 * 1000;

export async function POST(request: Request, context: { params: Promise<{ queueId: string }> }) {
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

    const { queueId } = await context.params;
    const validQueueId = uuidParamSchema.parse(queueId);

    const body = await parseJsonBody(request);
    const parsed = assignStaffSchema.parse(body);

    const assignment = await assignStaffToQueue({
      adminId: admin.profile.id,
      queueId: validQueueId,
      staffId: parsed.staffId,
    });

    return okResponse({ assignment }, "Staff member assigned to queue.", 201);
  } catch (error) {
    return handleApiError(error);
  }
}
