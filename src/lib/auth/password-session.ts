import "server-only";

import { getDashboardPathForRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditEvent } from "@/services/audit.service";
import { ensureStudentProfileFromAuthUser } from "@/services/auth.service";
import type { ApprovalStatus, ProfileRow, UserRole } from "@/types";

export interface AuthenticatedSessionResult {
  user: {
    id: string;
    fullName: string;
    collegeEmail: string;
    role: UserRole;
    approvalStatus: ApprovalStatus;
  };
  redirectTo: string;
}

export async function authenticatePasswordSession(params: {
  email: string;
  password: string;
  expectedRole?: UserRole;
  requireApprovedStatus?: boolean;
  auditAction?: string;
  invalidCredentialsMessage?: string;
}): Promise<AuthenticatedSessionResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email,
    password: params.password,
  });

  if (error || !data.user) {
    if (error?.message?.toLowerCase().includes("email not confirmed")) {
      throw new AppError(
        "Please confirm your college email address using the link sent to your inbox before signing in.",
        403,
        "FORBIDDEN"
      );
    }
    throw new AppError(
      params.invalidCredentialsMessage ?? "Invalid college email or password.",
      401,
      "UNAUTHORIZED"
    );
  }

  let profile: ProfileRow | null;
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

  if (params.expectedRole && profile.role !== params.expectedRole) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    throw new AppError(
      "This demo account does not have the expected access role.",
      403,
      "FORBIDDEN"
    );
  }

  if (params.requireApprovedStatus && profile.approval_status !== "approved") {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    throw new AppError(
      "This demo account is not currently active for queue access.",
      403,
      "FORBIDDEN"
    );
  }

  await recordAuditEvent({
    actorId: profile.id,
    action: params.auditAction ?? "user_logged_in",
    targetType: "profile",
    targetId: profile.id,
    metadata: {
      role: profile.role,
      ...(params.expectedRole ? { demoLogin: true } : {}),
    },
  });

  const redirectTo = getDashboardPathForRole(profile.role);

  return {
    user: {
      id: profile.id,
      fullName: profile.full_name,
      collegeEmail: profile.college_email,
      role: profile.role,
      approvalStatus: profile.approval_status,
    },
    redirectTo,
  };
}
