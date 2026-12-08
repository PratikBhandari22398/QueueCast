import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit, getClientIpAddress } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation/auth";
import { recordAuditEvent } from "@/services/audit.service";
import { registerStudentAccount } from "@/services/auth.service";

const REGISTER_RATE_LIMIT = 10;
const REGISTER_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const ip = getClientIpAddress(request);
    const rate = checkRateLimit(`auth:register:${ip}`, REGISTER_RATE_LIMIT, REGISTER_WINDOW_MS);
    if (!rate.allowed) {
      throw new AppError(
        `Too many registration attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = await parseJsonBody(request);
    const parsed = registerSchema.parse(body);
    const result = await registerStudentAccount(parsed);

    await recordAuditEvent({
      actorId: result.userId,
      action: "student_registered",
      targetType: "profile",
      targetId: result.userId,
      metadata: {
        email_confirmation_required: result.emailConfirmationRequired,
      },
    });

    const message = result.emailConfirmationRequired
      ? "Registration submitted. Confirm your college email address, then await administrator approval."
      : "Registration submitted and awaiting administrator approval.";

    return okResponse(result, message, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
