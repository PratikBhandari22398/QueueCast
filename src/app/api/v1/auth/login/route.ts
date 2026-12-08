import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { authenticatePasswordSession } from "@/lib/auth/password-session";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit, getClientIpAddress } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation/auth";

const LOGIN_RATE_LIMIT = 15;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const ip = getClientIpAddress(request);
    const rate = checkRateLimit(`auth:login:${ip}`, LOGIN_RATE_LIMIT, LOGIN_WINDOW_MS);
    if (!rate.allowed) {
      throw new AppError(
        `Too many sign-in attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = await parseJsonBody(request);
    const parsed = loginSchema.parse(body);

    const emailRate = checkRateLimit(
      `auth:login:email:${parsed.collegeEmail}`,
      LOGIN_RATE_LIMIT,
      LOGIN_WINDOW_MS
    );
    if (!emailRate.allowed) {
      throw new AppError(
        `Too many sign-in attempts for this account. Please try again in ${emailRate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const sessionResult = await authenticatePasswordSession({
      email: parsed.collegeEmail,
      password: parsed.password,
      auditAction: "user_logged_in",
    });

    return okResponse(sessionResult, "Signed in successfully.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
