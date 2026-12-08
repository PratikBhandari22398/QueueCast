import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { authenticatePasswordSession } from "@/lib/auth/password-session";
import { getDemoAccountCredentials } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit, getClientIpAddress } from "@/lib/rate-limit";
import { demoLoginSchema } from "@/lib/validation/auth";
import type { UserRole } from "@/types";

const DEMO_LOGIN_RATE_LIMIT = 20;
const DEMO_LOGIN_WINDOW_MS = 15 * 60 * 1000;

const ROLE_DISPLAY_LABELS: Record<UserRole, string> = {
  student: "Student Demo",
  staff: "Staff Demo",
  admin: "Admin Demo",
};

export async function POST(request: Request) {
  try {
    const ip = getClientIpAddress(request);
    const ipRate = checkRateLimit(
      `auth:demo-login:${ip}`,
      DEMO_LOGIN_RATE_LIMIT,
      DEMO_LOGIN_WINDOW_MS
    );
    if (!ipRate.allowed) {
      throw new AppError(
        `Too many demo sign-in attempts. Please try again in ${ipRate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = await parseJsonBody(request);
    const parsed = demoLoginSchema.parse(body);

    const roleRate = checkRateLimit(
      `auth:demo-login:${ip}:${parsed.role}`,
      DEMO_LOGIN_RATE_LIMIT,
      DEMO_LOGIN_WINDOW_MS
    );
    if (!roleRate.allowed) {
      throw new AppError(
        `Too many sign-in attempts for ${ROLE_DISPLAY_LABELS[parsed.role]}. Please try again in ${roleRate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const credentials = getDemoAccountCredentials(parsed.role);
    if (!credentials) {
      throw new AppError(
        `${ROLE_DISPLAY_LABELS[parsed.role]} is currently unavailable. Please configure isolated demo account credentials on the server or sign in manually.`,
        503,
        "CONFIGURATION_ERROR"
      );
    }

    const sessionResult = await authenticatePasswordSession({
      email: credentials.email,
      password: credentials.password,
      expectedRole: parsed.role,
      requireApprovedStatus: true,
      auditAction: "demo_user_logged_in",
      invalidCredentialsMessage: `Unable to authenticate the ${ROLE_DISPLAY_LABELS[parsed.role]} account. Please verify demo account configuration.`,
    });

    return okResponse(
      sessionResult,
      `Signed in to ${ROLE_DISPLAY_LABELS[parsed.role]} successfully.`,
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}
