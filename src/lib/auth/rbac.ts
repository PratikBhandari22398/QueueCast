import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import type { UserRole } from "@/types";
import {
  assertApprovedStudent,
  assertRoleAllowed,
  getDashboardPathForRole,
  sanitizeRedirectPath,
} from "./guards";
import { getServerSessionContext, type ServerSessionContext } from "./session";

export { assertApprovedStudent, assertRoleAllowed, getDashboardPathForRole, sanitizeRedirectPath };

export async function requireAuthenticatedUser(): Promise<ServerSessionContext> {
  const context = await getServerSessionContext();
  if (!context) {
    throw new AppError("Authentication required.", 401, "UNAUTHORIZED");
  }
  return context;
}

export async function requireRole(
  allowedRoles: readonly UserRole[]
): Promise<ServerSessionContext> {
  const context = await getServerSessionContext();
  return assertRoleAllowed(context, allowedRoles);
}

export async function requireStudent(): Promise<ServerSessionContext> {
  return requireRole(["student"]);
}

export async function requireApprovedStudent(): Promise<ServerSessionContext> {
  const context = await getServerSessionContext();
  return assertApprovedStudent(context);
}

export async function requireAdmin(): Promise<ServerSessionContext> {
  return requireRole(["admin"]);
}

export async function requireStaff(queueId?: string): Promise<ServerSessionContext> {
  const authed = await requireRole(["staff"]);
  if (!queueId) {
    return authed;
  }

  const supabase = await createSupabaseServerClient();
  const { data: assignment, error } = await supabase
    .from("staff_assignments")
    .select("id")
    .eq("staff_id", authed.profile.id)
    .eq("queue_id", queueId)
    .maybeSingle();

  if (error || !assignment) {
    throw new AppError("You are not assigned to this queue.", 403, "FORBIDDEN");
  }

  return authed;
}
