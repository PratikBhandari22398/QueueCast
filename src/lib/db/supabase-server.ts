import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { requireSupabasePublicEnv } from "@/lib/env/client";
import type { Database } from "@/types/database";

/**
 * Creates a typed request-scoped Supabase server client bound to Next.js cookies.
 * Uses the public anon key so all queries remain governed by Row Level Security (RLS).
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient<Database>> {
  const { url, anonKey } = requireSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, {
              ...options,
              path: options?.path ?? "/",
              sameSite: options?.sameSite ?? "lax",
              secure: process.env.NODE_ENV === "production" ? true : options?.secure,
            });
          });
        } catch {
          // Setting cookies is ignored when called from read-only Server Components.
        }
      },
    },
  });
}
