import "server-only";

import { z } from "zod";
import { getClientEnv, requireSupabasePublicEnv } from "./client";

const serverEnvSchema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema> & ReturnType<typeof getClientEnv>;

function normalizeOptionalSecret(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.includes("your_server_only_supabase_service_role_key_here") ||
    trimmed.includes("your_server_only_supabase_secret_key_here")
  ) {
    return undefined;
  }
  return trimmed;
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  const parsedServer = serverEnvSchema.parse({
    APP_ENV: process.env.APP_ENV || undefined,
    SUPABASE_SECRET_KEY: normalizeOptionalSecret(process.env.SUPABASE_SECRET_KEY),
    SUPABASE_SERVICE_ROLE_KEY: normalizeOptionalSecret(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  return {
    ...getClientEnv(),
    ...parsedServer,
  };
}

export function hasSupabaseAdminSecret(): boolean {
  const serverEnv = getServerEnv();
  return Boolean(serverEnv.SUPABASE_SECRET_KEY ?? serverEnv.SUPABASE_SERVICE_ROLE_KEY);
}

export function requireSupabaseServerAdminEnv(): {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
} {
  const publicEnv = requireSupabasePublicEnv();
  const serverEnv = getServerEnv();
  const adminKey = serverEnv.SUPABASE_SECRET_KEY ?? serverEnv.SUPABASE_SERVICE_ROLE_KEY;
  if (!adminKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY is not configured in the server environment."
    );
  }
  return {
    ...publicEnv,
    serviceRoleKey: adminKey,
  };
}
