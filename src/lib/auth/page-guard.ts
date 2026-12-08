import "server-only";

import { redirect } from "next/navigation";
import { getServerSessionContext, type ServerSessionContext } from "@/lib/auth/session";
import type { UserRole } from "@/types";

/**
 * Server Component guard for protected portal pages.
 * Redirects unauthenticated visitors to `/login` and unauthorized roles to `/unauthorized`.
 */
export async function requirePageRole(
  allowedRoles: readonly UserRole[],
  currentPath: string
): Promise<ServerSessionContext> {
  const session = await getServerSessionContext();
  if (!session) {
    const encodedNext = encodeURIComponent(currentPath);
    redirect(`/login?next=${encodedNext}`);
  }

  if (!allowedRoles.includes(session.profile.role)) {
    redirect("/unauthorized");
  }

  return session;
}
