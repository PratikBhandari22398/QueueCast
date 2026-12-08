export interface StagingIsolationEnv {
  APP_ENV?: string | undefined;
  NEXT_PUBLIC_SUPABASE_URL?: string | undefined;
  TEST_SUPABASE_URL?: string | undefined;
  TEST_SUPABASE_PUBLISHABLE_KEY?: string | undefined;
  TEST_SUPABASE_ANON_KEY?: string | undefined;
  TEST_SUPABASE_SECRET_KEY?: string | undefined;
  TEST_SUPABASE_SERVICE_ROLE_KEY?: string | undefined;
}

export interface ValidatedStagingConfig {
  canRun: boolean;
  reason?: string;
  testUrl?: string;
  testPublishableKey?: string;
  testSecretKey?: string;
}

function normalizeUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/\/+$/, "").toLowerCase();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Fail-closed guard for staging/test database operations.
 * Throws immediately on dangerous misconfigurations (production env, main URL collision,
 * or publishable key mistakenly placed in TEST_SUPABASE_SECRET_KEY).
 */
export function evaluateStagingIsolation(env: StagingIsolationEnv): ValidatedStagingConfig {
  if (env.APP_ENV === "production") {
    throw new Error("FAIL_CLOSED: Refusing to run staging database tests when APP_ENV=production.");
  }

  const testUrl = normalizeUrl(env.TEST_SUPABASE_URL);
  const mainUrl = normalizeUrl(env.NEXT_PUBLIC_SUPABASE_URL);

  if (testUrl && mainUrl && testUrl === mainUrl) {
    throw new Error(
      "FAIL_CLOSED: TEST_SUPABASE_URL matches NEXT_PUBLIC_SUPABASE_URL. Refusing to target the main Supabase project."
    );
  }

  const testPublishableKey = (
    env.TEST_SUPABASE_PUBLISHABLE_KEY ?? env.TEST_SUPABASE_ANON_KEY
  )?.trim();
  const testSecretKey = (
    env.TEST_SUPABASE_SECRET_KEY ?? env.TEST_SUPABASE_SERVICE_ROLE_KEY
  )?.trim();

  if (testSecretKey && testSecretKey.startsWith("sb_publishable_")) {
    throw new Error(
      "FAIL_CLOSED: TEST_SUPABASE_SECRET_KEY starts with 'sb_publishable_'. A server secret key (sb_secret_...) is required."
    );
  }

  if (env.APP_ENV !== "test") {
    return {
      canRun: false,
      reason: "APP_ENV must be set to 'test' before executing staging database tests.",
    };
  }

  if (!testUrl || !testPublishableKey || !testSecretKey) {
    return {
      canRun: false,
      reason:
        "Missing one or more required TEST_SUPABASE_URL, TEST_SUPABASE_PUBLISHABLE_KEY, or TEST_SUPABASE_SECRET_KEY values.",
    };
  }

  return {
    canRun: true,
    testUrl,
    testPublishableKey,
    testSecretKey,
  };
}
