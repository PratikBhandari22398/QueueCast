import { handleApiError, okResponse } from "@/lib/api/response";
import { requireApprovedStudent } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { joinQueueAtomic } from "@/services/ticket.service";

const JOIN_RATE_LIMIT = 20;
const JOIN_WINDOW_MS = 60 * 1000;

export async function POST(_request: Request, context: { params: Promise<{ queueId: string }> }) {
  try {
    const student = await requireApprovedStudent();
    const rate = checkRateLimit(
      `ticket:join:${student.profile.id}`,
      JOIN_RATE_LIMIT,
      JOIN_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many queue join attempts. Please retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { queueId } = await context.params;
    const validQueueId = uuidParamSchema.parse(queueId);

    const ticket = await joinQueueAtomic({ queueId: validQueueId });
    return okResponse({ ticket }, "Joined queue successfully.", 201);
  } catch (error) {
    return handleApiError(error);
  }
}
