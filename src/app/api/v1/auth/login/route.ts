import { handleApiError, okResponse, parseJsonBody } from "@/lib/api/response";
import { getDashboardPathForRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit, getClientIpAddress } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation/auth";
import { recordAuditEvent } from "@/services/audit.service";
import { ensureStudentProfileFromAuthUser } from "@/services/auth.service";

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

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.collegeEmail,
      password: parsed.password,
    });

    if (error || !data.user) {
      if (error?.message?.toLowerCase().includes("email not confirmed")) {
        throw new AppError(
          "Please confirm your college email address using the link sent to your inbox before signing in.",
          403,
          "FORBIDDEN"
        );
      }
      throw new AppError("Invalid college email or password.", 401, "UNAUTHORIZED");
    }

    let profile;
    try {
      profile = await ensureStudentProfileFromAuthUser(supabase, data.user);
    } catch (profileErr) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      throw profileErr;
    }

    if (!profile) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      throw new AppError(
        "Your account profile could not be loaded. Please contact an administrator.",
        403,
        "FORBIDDEN"
      );
    }

    await recordAuditEvent({
      actorId: profile.id,
      action: "user_logged_in",
      targetType: "profile",
      targetId: profile.id,
      metadata: {
        role: profile.role,
      },
    });

    const redirectTo = getDashboardPathForRole(profile.role);

    return okResponse(
      {
        user: {
          id: profile.id,
          fullName: profile.full_name,
          collegeEmail: profile.college_email,
          role: profile.role,
          approvalStatus: profile.approval_status,
        },
        redirectTo,
      },
      "Signed in successfully.",
      200
    );
  } catch (error) {
    return handleApiError(error);
  }
}
