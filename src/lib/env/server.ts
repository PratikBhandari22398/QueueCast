import "server-only";

import { z } from "zod";
import { getClientEnv, requireSupabasePublicEnv } from "./client";

const serverEnvSchema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  DEMO_LOGIN_ENABLED: z.enum(["true", "false"]).default("false"),
  DEMO_STUDENT_EMAIL: z.string().email().optional(),
  DEMO_STUDENT_PASSWORD: z.string().min(1).optional(),
  DEMO_STAFF_EMAIL: z.string().email().optional(),
  DEMO_STAFF_PASSWORD: z.string().min(1).optional(),
  DEMO_ADMIN_EMAIL: z.string().email().optional(),
  DEMO_ADMIN_PASSWORD: z.string().min(1).optional(),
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
    trimmed.includes("your_server_only_supabase_secret_key_here") ||
    trimmed.includes("replace_with_demo_") ||
    trimmed.includes("your_demo_")
  ) {
    return undefined;
  }
  return trimmed;
}

function normalizeOptionalEmail(value: string | undefined): string | undefined {
  const normalized = normalizeOptionalSecret(value);
  if (!normalized || !normalized.includes("@")) {
    return undefined;
  }
  return normalized.toLowerCase();
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  const parsedServer = serverEnvSchema.parse({
    APP_ENV: process.env.APP_ENV || undefined,
    SUPABASE_SECRET_KEY: normalizeOptionalSecret(process.env.SUPABASE_SECRET_KEY),
    SUPABASE_SERVICE_ROLE_KEY: normalizeOptionalSecret(process.env.SUPABASE_SERVICE_ROLE_KEY),
    DEMO_LOGIN_ENABLED: process.env.DEMO_LOGIN_ENABLED === "true" ? "true" : "false",
    DEMO_STUDENT_EMAIL: normalizeOptionalEmail(process.env.DEMO_STUDENT_EMAIL),
    DEMO_STUDENT_PASSWORD: normalizeOptionalSecret(process.env.DEMO_STUDENT_PASSWORD),
    DEMO_STAFF_EMAIL: normalizeOptionalEmail(process.env.DEMO_STAFF_EMAIL),
    DEMO_STAFF_PASSWORD: normalizeOptionalSecret(process.env.DEMO_STAFF_PASSWORD),
    DEMO_ADMIN_EMAIL: normalizeOptionalEmail(process.env.DEMO_ADMIN_EMAIL),
    DEMO_ADMIN_PASSWORD: normalizeOptionalSecret(process.env.DEMO_ADMIN_PASSWORD),
  });

  return {
    ...getClientEnv(),
    ...parsedServer,
  };
}

export interface DemoAccountCredential {
  email: string;
  password: string;
}

export function getDemoAccountCredentials(
  role: "student" | "staff" | "admin"
): DemoAccountCredential | null {
  const serverEnv = getServerEnv();
  if (serverEnv.DEMO_LOGIN_ENABLED !== "true") {
    return null;
  }

  const credentialMap: Record<
    "student" | "staff" | "admin",
    { email?: string | undefined; password?: string | undefined }
  > = {
    student: {
      email: serverEnv.DEMO_STUDENT_EMAIL,
      password: serverEnv.DEMO_STUDENT_PASSWORD,
    },
    staff: {
      email: serverEnv.DEMO_STAFF_EMAIL,
      password: serverEnv.DEMO_STAFF_PASSWORD,
    },
    admin: {
      email: serverEnv.DEMO_ADMIN_EMAIL,
      password: serverEnv.DEMO_ADMIN_PASSWORD,
    },
  };

  const entry = credentialMap[role];
  if (!entry.email || !entry.password) {
    return null;
  }

  return {
    email: entry.email,
    password: entry.password,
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
