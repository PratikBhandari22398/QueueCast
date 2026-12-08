import { handleApiError, okResponse } from "@/lib/api/response";
import { requireStaff } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation/auth";
import { skipTicketForStaff } from "@/services/staff.service";

const STAFF_ACTION_RATE_LIMIT = 60;
const STAFF_ACTION_WINDOW_MS = 60 * 1000;

export async function POST(_request: Request, context: { params: Promise<{ ticketId: string }> }) {
  try {
    const staff = await requireStaff();
    const rate = checkRateLimit(
      `staff:skip:${staff.profile.id}`,
      STAFF_ACTION_RATE_LIMIT,
      STAFF_ACTION_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Too many ticket updates. Please retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { ticketId } = await context.params;
    const validTicketId = uuidParamSchema.parse(ticketId);

    const ticket = await skipTicketForStaff({
      staffId: staff.profile.id,
      ticketId: validTicketId,
    });

    return okResponse(
      {
        ticket: {
          id: ticket.id,
          queueId: ticket.queue_id,
          ticketCode: ticket.ticket_code,
          status: ticket.status,
          skippedAt: ticket.skipped_at,
        },
      },
      `Ticket ${ticket.ticket_code} marked as skipped / no-show.`,
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}
