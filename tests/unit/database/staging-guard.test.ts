import { describe, expect, it } from "vitest";
import { evaluateStagingIsolation } from "../../helpers/staging-guard";

describe("Staging Isolation Fail-Closed Guard", () => {
  it("throws FAIL_CLOSED if APP_ENV is production", () => {
    expect(() =>
      evaluateStagingIsolation({
        APP_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://main.supabase.co",
        TEST_SUPABASE_URL: "https://staging.supabase.co",
      })
    ).toThrow(/APP_ENV=production/);
  });

  it("throws FAIL_CLOSED if TEST_SUPABASE_URL matches NEXT_PUBLIC_SUPABASE_URL", () => {
    expect(() =>
      evaluateStagingIsolation({
        APP_ENV: "test",
        NEXT_PUBLIC_SUPABASE_URL: "https://main-project-example.supabase.co/",
        TEST_SUPABASE_URL: "https://main-project-example.supabase.co",
        TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
        TEST_SUPABASE_SECRET_KEY: "sb_secret_test",
      })
    ).toThrow(/matches NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("throws FAIL_CLOSED if a publishable key is placed in TEST_SUPABASE_SECRET_KEY", () => {
    expect(() =>
      evaluateStagingIsolation({
        APP_ENV: "test",
        NEXT_PUBLIC_SUPABASE_URL: "https://main.supabase.co",
        TEST_SUPABASE_URL: "https://staging.supabase.co",
        TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
        TEST_SUPABASE_SECRET_KEY: "sb_publishable_wrong",
      })
    ).toThrow(/sb_publishable_/);
  });

  it("returns canRun=false cleanly when APP_ENV is not test or TEST_SUPABASE_SECRET_KEY is missing", () => {
    const devMode = evaluateStagingIsolation({
      APP_ENV: "development",
      NEXT_PUBLIC_SUPABASE_URL: "https://main.supabase.co",
      TEST_SUPABASE_URL: "https://staging.supabase.co",
      TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      TEST_SUPABASE_SECRET_KEY: "sb_secret_test",
    });
    expect(devMode.canRun).toBe(false);

    const missingSecret = evaluateStagingIsolation({
      APP_ENV: "test",
      NEXT_PUBLIC_SUPABASE_URL: "https://main.supabase.co",
      TEST_SUPABASE_URL: "https://staging.supabase.co",
      TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
    expect(missingSecret.canRun).toBe(false);
  });

  it("permits staging execution only when APP_ENV=test, URLs differ, and all three keys are valid", () => {
    const valid = evaluateStagingIsolation({
      APP_ENV: "test",
      NEXT_PUBLIC_SUPABASE_URL: "https://main-project-example.supabase.co",
      TEST_SUPABASE_URL: "https://staging-project-example.supabase.co",
      TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      TEST_SUPABASE_SECRET_KEY: "sb_secret_test",
    });
    expect(valid.canRun).toBe(true);
    expect(valid.testUrl).toBe("https://staging-project-example.supabase.co");
  });
});
