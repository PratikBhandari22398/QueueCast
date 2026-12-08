import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { rejectVerificationSchema, uuidParamSchema } from "@/lib/validation/auth";
import { reviewStudentVerification } from "@/services/verification.service";

const ADMIN_REVIEW_RATE_LIMIT = 60;
const ADMIN_REVIEW_WINDOW_MS = 60 * 1000;

export async function POST(request: Request, context: { params: Promise<{ userId: string }> }) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(
      `admin:review:${admin.profile.id}`,
      ADMIN_REVIEW_RATE_LIMIT,
      ADMIN_REVIEW_WINDOW_MS
    );
    if (!rate.allowed) {
      throw new AppError(
        `Rate limit reached for administrative reviews. Retry in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { userId } = await context.params;
    const studentUserId = uuidParamSchema.parse(userId);
    const body = await parseJsonBody(request);
    const parsed = rejectVerificationSchema.parse(body);

    const verification = await reviewStudentVerification({
      adminId: admin.profile.id,
      studentUserId,
      decision: "rejected",
      rejectionReason: parsed.reason,
    });

    return okResponse({ verification }, "Student registration rejected.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
