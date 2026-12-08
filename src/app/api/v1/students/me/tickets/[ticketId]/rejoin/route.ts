import { handleApiError, okResponse } from "@/lib/api/response";
import { requireApprovedStudent } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { rejoinFromSkippedTicket } from "@/services/ticket.service";

const REJOIN_RATE_LIMIT = 20;
const REJOIN_WINDOW_MS = 60 * 1000;

export async function POST(_request: Request, context: { params: Promise<{ ticketId: string }> }) {
  try {
    const student = await requireApprovedStudent();
    const rate = checkRateLimit(
      `ticket:rejoin:${student.profile.id}`,
      REJOIN_RATE_LIMIT,
      REJOIN_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many rejoin attempts. Please retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { ticketId } = await context.params;
    const validTicketId = uuidParamSchema.parse(ticketId);

    const ticket = await rejoinFromSkippedTicket({
      studentId: student.profile.id,
      skippedTicketId: validTicketId,
    });

    return okResponse(
      { ticket },
      `Rejoined ${ticket.queueName} with new ticket ${ticket.ticketCode}.`,
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
