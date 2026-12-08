import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseServerAdminEnv } from "@/lib/env/server";
import type { Database } from "@/types/database";

/**
 * Creates a server-only Supabase admin client using the service_role key.
 * NEVER import or call this from client components or browser code.
 * Use strictly for privileged server operations (e.g., isolated dev seeding or verified admin tasks).
 */
export function createSupabaseServiceRoleClient(): SupabaseClient<Database> {
  const { url, serviceRoleKey } = requireSupabaseServerAdminEnv();
  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
