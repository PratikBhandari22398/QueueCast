// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  ensureStudentProfileFromAuthUser: vi.fn(),
  recordAuditEvent: vi.fn(async () => undefined),
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      signOut: mocks.signOut,
    },
  })),
}));

vi.mock("@/services/auth.service", () => ({
  ensureStudentProfileFromAuthUser: mocks.ensureStudentProfileFromAuthUser,
}));

vi.mock("@/services/audit.service", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

import { POST as demoLoginPost } from "@/app/api/v1/auth/demo-login/route";
import { getDemoAccountCredentials, getServerEnv } from "@/lib/env/server";
import { demoLoginSchema } from "@/lib/validation/auth";

const DEMO_ENV_KEYS = [
  "DEMO_LOGIN_ENABLED",
  "DEMO_STUDENT_EMAIL",
  "DEMO_STUDENT_PASSWORD",
  "DEMO_STAFF_EMAIL",
  "DEMO_STAFF_PASSWORD",
  "DEMO_ADMIN_EMAIL",
  "DEMO_ADMIN_PASSWORD",
] as const;

describe("1-Click Evaluator Demo Login Security & Config", () => {
  const originalEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitsForTest();
    for (const key of DEMO_ENV_KEYS) {
      originalEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of DEMO_ENV_KEYS) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  });

  it("keeps demo credentials disabled unless DEMO_LOGIN_ENABLED=true, strips placeholders, and blocks browser context", () => {
    process.env.DEMO_STUDENT_EMAIL = "demo.student@example.edu";
    process.env.DEMO_STUDENT_PASSWORD = "SecretDemoPassword123!";
    expect(getDemoAccountCredentials("student")).toBeNull();

    process.env.DEMO_LOGIN_ENABLED = "true";
    expect(getDemoAccountCredentials("student")).toEqual({
      email: "demo.student@example.edu",
      password: "SecretDemoPassword123!",
    });

    process.env.DEMO_STAFF_EMAIL = "demo.staff@example.edu";
    process.env.DEMO_STAFF_PASSWORD = "replace_with_demo_staff_password";
    expect(getDemoAccountCredentials("staff")).toBeNull();

    vi.stubGlobal("window", {});
    try {
      expect(() => getServerEnv()).toThrow(/only be called on the server/i);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("rejects non-allowlisted roles and extra payload fields (422)", async () => {
    expect(() => demoLoginSchema.parse({ role: "superadmin" })).toThrow();
    expect(() =>
      demoLoginSchema.parse({ role: "admin", collegeEmail: "attacker@example.com" })
    ).toThrow();

    const res = await demoLoginPost(
      new Request("http://localhost:3000/api/v1/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
        body: JSON.stringify({ role: "admin", collegeEmail: "spoof@example.com" }),
      })
    );

    expect(res.status).toBe(422);
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("returns 503 without leaking credentials or env names when demo credentials are unavailable", async () => {
    const res = await demoLoginPost(
      new Request("http://localhost:3000/api/v1/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.11" },
        body: JSON.stringify({ role: "student" }),
      })
    );

    expect(res.status).toBe(503);
    const bodyText = await res.text();
    expect(bodyText).not.toContain("DEMO_STUDENT_");
    expect(bodyText).not.toContain("SUPABASE_");
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("signs out locally and denies access (403) if DB profile role mismatches clicked demo role", async () => {
    process.env.DEMO_LOGIN_ENABLED = "true";
    process.env.DEMO_STUDENT_EMAIL = "demo.student@example.test";
    process.env.DEMO_STUDENT_PASSWORD = "DemoStudentSecret123!";

    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u-mismatch" } },
      error: null,
    });
    mocks.ensureStudentProfileFromAuthUser.mockResolvedValue({
      id: "u-mismatch",
      full_name: "Misconfigured Admin",
      college_email: "demo.student@example.test",
      role: "admin",
      approval_status: "approved",
    });

    const res = await demoLoginPost(
      new Request("http://localhost:3000/api/v1/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.12" },
        body: JSON.stringify({ role: "student" }),
      })
    );

    expect(res.status).toBe(403);
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
  });

  it("signs out locally and denies access (403) if demo account is not approved", async () => {
    process.env.DEMO_LOGIN_ENABLED = "true";
    process.env.DEMO_STUDENT_EMAIL = "demo.pending@example.test";
    process.env.DEMO_STUDENT_PASSWORD = "DemoPendingSecret123!";

    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u-pending" } },
      error: null,
    });
    mocks.ensureStudentProfileFromAuthUser.mockResolvedValue({
      id: "u-pending",
      full_name: "Pending Demo Student",
      college_email: "demo.pending@example.test",
      role: "student",
      approval_status: "pending",
    });

    const res = await demoLoginPost(
      new Request("http://localhost:3000/api/v1/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.13" },
        body: JSON.stringify({ role: "student" }),
      })
    );

    expect(res.status).toBe(403);
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("authenticates Student, Staff, and Admin via Supabase Auth and routes using trusted DB roles", async () => {
    process.env.DEMO_LOGIN_ENABLED = "true";
    process.env.DEMO_STUDENT_EMAIL = "demo.student@example.test";
    process.env.DEMO_STUDENT_PASSWORD = "DemoStudentSecret123!";
    process.env.DEMO_STAFF_EMAIL = "demo.staff@example.test";
    process.env.DEMO_STAFF_PASSWORD = "DemoStaffSecret123!";
    process.env.DEMO_ADMIN_EMAIL = "demo.admin@example.test";
    process.env.DEMO_ADMIN_PASSWORD = "DemoAdminSecret123!";

    const cases = [
      {
        role: "student" as const,
        expectedEmail: "demo.student@example.test",
        expectedPassword: "DemoStudentSecret123!",
        expectedRedirect: "/student",
      },
      {
        role: "staff" as const,
        expectedEmail: "demo.staff@example.test",
        expectedPassword: "DemoStaffSecret123!",
        expectedRedirect: "/staff",
      },
      {
        role: "admin" as const,
        expectedEmail: "demo.admin@example.test",
        expectedPassword: "DemoAdminSecret123!",
        expectedRedirect: "/admin",
      },
    ];

    for (const testCase of cases) {
      mocks.signInWithPassword.mockResolvedValueOnce({
        data: { user: { id: `u-${testCase.role}` } },
        error: null,
      });
      mocks.ensureStudentProfileFromAuthUser.mockResolvedValueOnce({
        id: `u-${testCase.role}`,
        full_name: `Demo ${testCase.role}`,
        college_email: testCase.expectedEmail,
        role: testCase.role,
        approval_status: "approved",
      });

      const res = await demoLoginPost(
        new Request("http://localhost:3000/api/v1/auth/demo-login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": `203.0.113.2${cases.indexOf(testCase)}`,
          },
          body: JSON.stringify({ role: testCase.role }),
        })
      );

      expect(res.status).toBe(200);
      const payload = (await res.json()) as {
        success: boolean;
        data: { redirectTo: string; user: { role: string } };
      };
      expect(payload.success).toBe(true);
      expect(payload.data.redirectTo).toBe(testCase.expectedRedirect);
      expect(payload.data.user.role).toBe(testCase.role);
      expect(mocks.signInWithPassword).toHaveBeenLastCalledWith({
        email: testCase.expectedEmail,
        password: testCase.expectedPassword,
      });
      expect(mocks.recordAuditEvent).toHaveBeenLastCalledWith({
        actorId: `u-${testCase.role}`,
        action: "demo_user_logged_in",
        targetType: "profile",
        targetId: `u-${testCase.role}`,
        metadata: {
          role: testCase.role,
          demoLogin: true,
        },
      });
    }
  });

  it("enforces rate limiting (429) on repeated demo login requests", async () => {
    process.env.DEMO_LOGIN_ENABLED = "true";
    process.env.DEMO_STUDENT_EMAIL = "demo.student@example.test";
    process.env.DEMO_STUDENT_PASSWORD = "DemoStudentSecret123!";
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });

    for (let i = 0; i < 20; i += 1) {
      const res = await demoLoginPost(
        new Request("http://localhost:3000/api/v1/auth/demo-login", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.77" },
          body: JSON.stringify({ role: "student" }),
        })
      );
      expect(res.status).toBe(401);
    }

    const blocked = await demoLoginPost(
      new Request("http://localhost:3000/api/v1/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.77" },
        body: JSON.stringify({ role: "student" }),
      })
    );
    expect(blocked.status).toBe(429);
  });
});
