import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { getAuthenticatedSupabaseUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getClientEnv } from "@/lib/env/client";
import { AppError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logger";
import { checkRateLimit, getClientIpAddress } from "@/lib/rate-limit";
import { passwordResetRequestSchema, passwordUpdateSchema } from "@/lib/validation/auth";
import { recordAuditEvent } from "@/services/audit.service";

const RESET_RATE_LIMIT = 5;
const RESET_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const ip = getClientIpAddress(request);
    const rate = checkRateLimit(`auth:pwreset:${ip}`, RESET_RATE_LIMIT, RESET_WINDOW_MS);
    if (!rate.allowed) {
      throw new AppError(
        `Too many password reset requests. Please try again in ${rate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = await parseJsonBody(request);
    const parsed = passwordResetRequestSchema.parse(body);

    const emailRate = checkRateLimit(
      `auth:pwreset:email:${parsed.collegeEmail}`,
      RESET_RATE_LIMIT,
      RESET_WINDOW_MS
    );
    if (!emailRate.allowed) {
      throw new AppError(
        `Too many password reset requests for this email. Please try again in ${emailRate.retryAfterSeconds} seconds.`,
        429,
        "RATE_LIMITED"
      );
    }

    const supabase = await createSupabaseServerClient();
    const { NEXT_PUBLIC_APP_URL } = getClientEnv();

    const { error } = await supabase.auth.resetPasswordForEmail(parsed.collegeEmail, {
      redirectTo: `${NEXT_PUBLIC_APP_URL}/auth/callback?next=/reset-password`,
    });

    if (error) {
      // Log rate or provider failures without disclosing whether an email is registered.
      logger.warn("password_reset_dispatch_error", {
        code: error.code ?? error.message,
      });
    }

    return okResponse(
      { requested: true },
      "If an account matches that college email address, a password reset link has been sent.",
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getAuthenticatedSupabaseUser();
    if (!user) {
      throw new AppError(
        "Your password reset session is missing or expired. Please request a new reset link.",
        401,
        "UNAUTHORIZED"
      );
    }

    const body = await parseJsonBody(request);
    const parsed = passwordUpdateSchema.parse(body);

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.updateUser({
      password: parsed.password,
    });

    if (error) {
      const msg = error.message?.toLowerCase() ?? "";
      if (msg.includes("same password") || error.code === "same_password") {
        throw new AppError(
          "New password must be different from your current password.",
          422,
          "VALIDATION_ERROR"
        );
      }
      throw new AppError(
        "Unable to update password. Please choose a stronger password.",
        400,
        "BAD_REQUEST"
      );
    }

    await recordAuditEvent({
      actorId: user.id,
      action: "password_updated",
      targetType: "profile",
      targetId: user.id,
    });

    return okResponse({ updated: true }, "Password updated successfully.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
