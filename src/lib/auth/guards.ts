import { AppError } from "@/lib/errors/app-error";
import type { ApprovalStatus, UserRole } from "@/types";

export interface RolePrincipal {
  id: string;
  role: UserRole;
  approval_status: ApprovalStatus;
}

export function assertAuthenticatedPrincipal<T extends { profile: RolePrincipal }>(
  context: T | null
): T {
  if (!context) {
    throw new AppError("Authentication required.", 401, "UNAUTHORIZED");
  }
  return context;
}

export function assertRoleAllowed<T extends { profile: RolePrincipal }>(
  context: T | null,
  allowedRoles: readonly UserRole[]
): T {
  const authed = assertAuthenticatedPrincipal(context);
  if (!allowedRoles.includes(authed.profile.role)) {
    throw new AppError("You do not have permission to perform this action.", 403, "FORBIDDEN");
  }
  return authed;
}

export function assertApprovedStudent<T extends { profile: RolePrincipal }>(context: T | null): T {
  const authed = assertRoleAllowed(context, ["student"]);
  if (authed.profile.approval_status !== "approved") {
    const statusMessage =
      authed.profile.approval_status === "rejected"
        ? "Your student registration was rejected. Contact an administrator for details."
        : "Your student account is pending administrator approval.";
    throw new AppError(statusMessage, 403, "FORBIDDEN");
  }
  return authed;
}

export function sanitizeRedirectPath(nextPath: string | null | undefined, fallback = "/"): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "staff":
      return "/staff";
    case "student":
      return "/student";
  }
}
