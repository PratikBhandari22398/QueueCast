import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { requireAdmin, requireStaff } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { rejectVerificationSchema, uuidParamSchema } from "@/lib/validation/auth";
import { setQueueActiveState } from "@/services/queue.service";
import { completeTicketForStaff, skipTicketForStaff } from "@/services/staff.service";
import { reviewStudentVerification } from "@/services/verification.service";

const ADMIN_MUTATION_RATE_LIMIT = 60;
const STAFF_ACTION_RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60 * 1000;

function enforceScopedRateLimit(key: string, limit: number, retryPrefix: string): void {
  const rate = checkRateLimit(key, limit, RATE_WINDOW_MS);
  if (!rate.allowed) {
    throw new AppError(
      `${retryPrefix} Retry in ${rate.retryAfterSeconds} seconds.`,
      429,
      "RATE_LIMITED"
    );
  }
}

/**
 * Shared handler for `POST /api/v1/admin/queues/[queueId]/activate` and `/deactivate`.
 */
export async function handleQueueActivationToggle(
  paramsPromise: Promise<{ queueId: string }>,
  isActive: boolean
) {
  try {
    const admin = await requireAdmin();
    enforceScopedRateLimit(
      `admin:queue:toggle:${admin.profile.id}`,
      ADMIN_MUTATION_RATE_LIMIT,
      "Too many queue status changes. Please retry in a moment."
    );

    const { queueId } = await paramsPromise;
    const validQueueId = uuidParamSchema.parse(queueId);

    const queue = await setQueueActiveState({
      adminId: admin.profile.id,
      queueId: validQueueId,
      isActive,
    });

    return okResponse(
      { queue },
      isActive ? "Queue activated successfully." : "Queue deactivated successfully.",
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Shared handler for `POST /api/v1/staff/tickets/[ticketId]/complete` and `/skip`.
 */
export async function handleStaffTicketTransition(
  paramsPromise: Promise<{ ticketId: string }>,
  action: "complete" | "skip"
) {
  try {
    const staff = await requireStaff();
    enforceScopedRateLimit(
      `staff:${action}:${staff.profile.id}`,
      STAFF_ACTION_RATE_LIMIT,
      "Too many ticket updates."
    );

    const { ticketId } = await paramsPromise;
    const validTicketId = uuidParamSchema.parse(ticketId);

    if (action === "complete") {
      const ticket = await completeTicketForStaff({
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
            completedAt: ticket.completed_at,
          },
        },
        `Ticket ${ticket.ticket_code} marked completed.`,
        200
      );
    }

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

/**
 * Shared handler for `POST /api/v1/admin/registrations/[userId]/approve` and `/reject`.
 */
export async function handleRegistrationReview(
  request: Request | null,
  paramsPromise: Promise<{ userId: string }>,
  decision: "approved" | "rejected"
) {
  try {
    const admin = await requireAdmin();
    enforceScopedRateLimit(
      `admin:review:${admin.profile.id}`,
      ADMIN_MUTATION_RATE_LIMIT,
      "Rate limit reached for administrative reviews."
    );

    const { userId } = await paramsPromise;
    const studentUserId = uuidParamSchema.parse(userId);

    let rejectionReason: string | undefined;
    if (decision === "rejected") {
      if (!request) {
        throw new AppError("Request body must be valid JSON.", 400, "BAD_REQUEST");
      }
      const body = await parseJsonBody(request);
      const parsed = rejectVerificationSchema.parse(body);
      rejectionReason = parsed.reason;
    }

    const verification = await reviewStudentVerification({
      adminId: admin.profile.id,
      studentUserId,
      decision,
      ...(rejectionReason !== undefined ? { rejectionReason } : {}),
    });

    return okResponse(
      { verification },
      decision === "approved" ? "Student registration approved." : "Student registration rejected.",
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}
