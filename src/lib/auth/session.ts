import "server-only";

import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import type { ProfileRow } from "@/types";

export interface ServerSessionContext {
  authUser: User;
  profile: ProfileRow;
}

async function hasSupabaseAuthCookie(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    return cookieStore.getAll().some((cookie) => cookie.name.startsWith("sb-"));
  } catch {
    return true;
  }
}

/**
 * Validates the authenticated user via Supabase Auth (getUser) and loads the
 * trusted profile record from PostgreSQL. Never trusts client-supplied roles.
 */
export async function getServerSessionContext(): Promise<ServerSessionContext | null> {
  if (!(await hasSupabaseAuthCookie())) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return null;
  }

  return {
    authUser: user,
    profile,
  };
}

/**
 * Ensures an authenticated Supabase user exists even before their profiles row
 * has been provisioned (used during email-confirmation callback provisioning).
 */
export async function getAuthenticatedSupabaseUser(): Promise<User | null> {
  if (!(await hasSupabaseAuthCookie())) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }
  return user;
}

export function assertAuthenticatedSession(
  context: ServerSessionContext | null
): ServerSessionContext {
  if (!context) {
    throw new AppError("Authentication required.", 401, "UNAUTHORIZED");
  }
  return context;
}
