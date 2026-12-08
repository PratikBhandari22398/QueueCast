import { handleApiError, okResponse } from "@/lib/api/response";
import { requireStaff } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { callNextTicketForStaff } from "@/services/staff.service";

const STAFF_ACTION_RATE_LIMIT = 60;
const STAFF_ACTION_WINDOW_MS = 60 * 1000;

export async function POST(_request: Request, context: { params: Promise<{ queueId: string }> }) {
  try {
    const { queueId } = await context.params;
    const validQueueId = uuidParamSchema.parse(queueId);
    const staff = await requireStaff(validQueueId);

    const rate = checkRateLimit(
      `staff:call-next:${staff.profile.id}`,
      STAFF_ACTION_RATE_LIMIT,
      STAFF_ACTION_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many queue calls. Please retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const result = await callNextTicketForStaff({
      staffId: staff.profile.id,
      queueId: validQueueId,
    });

    return okResponse(
      {
        queueId: result.queue.id,
        calledTicket: {
          id: result.ticket.id,
          ticketCode: result.ticket.ticket_code,
          status: result.ticket.status,
          calledAt: result.ticket.called_at,
        },
      },
      `Ticket ${result.ticket.ticket_code} called.`,
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}
