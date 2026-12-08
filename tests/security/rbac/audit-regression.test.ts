import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  exchangeCodeForSession: vi.fn(),
  ensureStudentProfileFromAuthUser: vi.fn(),
  recordAuditEvent: vi.fn(async () => undefined),
  profileMaybeSingle: vi.fn(),
  verificationMaybeSingle: vi.fn(),
  verificationUpdateSingle: vi.fn(),
  verificationRollbackEq: vi.fn(async () => ({ error: null })),
  profileUpdateEq: vi.fn(),
}));

vi.mock("@/services/audit.service", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

vi.mock("@/services/auth.service", () => ({
  registerStudentAccount: vi.fn(),
  ensureStudentProfileFromAuthUser: mocks.ensureStudentProfileFromAuthUser,
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      signOut: mocks.signOut,
      exchangeCodeForSession: mocks.exchangeCodeForSession,
    },
    from: vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: mocks.profileMaybeSingle,
            })),
          })),
          update: vi.fn(() => ({
            eq: mocks.profileUpdateEq,
          })),
        };
      }
      if (table === "student_verifications") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: mocks.verificationMaybeSingle,
            })),
          })),
          update: vi.fn(() => ({
            eq: vi.fn(() => ({
              select: vi.fn(() => ({
                single: mocks.verificationUpdateSingle,
              })),
              then: (resolve: (val: { error: null }) => void) =>
                Promise.resolve({ error: null }).then(resolve),
            })),
          })),
        };
      }
      return {};
    }),
  })),
}));

import { GET as callbackGet } from "@/app/auth/callback/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { AppError } from "@/lib/errors/app-error";
import { reviewStudentVerification } from "@/services/verification.service";

describe("Phase 2.1 Security Audit Regression Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitsForTest();
  });

  it("enforces per-email login rate limits even when x-forwarded-for rotates", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });

    for (let i = 1; i <= 15; i += 1) {
      const res = await loginPost(
        new Request("http://localhost:3000/api/v1/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": `192.0.2.${i}`,
          },
          body: JSON.stringify({
            collegeEmail: "target.student@college.edu",
            password: "WrongPassword123",
          }),
        })
      );
      expect(res.status).toBe(401);
    }

    const blocked = await loginPost(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.99",
        },
        body: JSON.stringify({
          collegeEmail: "TARGET.STUDENT@college.edu",
          password: "WrongPassword123",
        }),
      })
    );

    expect(blocked.status).toBe(429);
  });

  it("signs out broken local session if post-login profile provisioning conflicts", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u-conflict" } },
      error: null,
    });
    mocks.ensureStudentProfileFromAuthUser.mockRejectedValue(
      new AppError(
        "This Student ID number is already registered with another account.",
        409,
        "CONFLICT"
      )
    );

    const res = await loginPost(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.1.0.5" },
        body: JSON.stringify({
          collegeEmail: "student@college.edu",
          password: "StrongPassword123!",
        }),
      })
    );

    expect(res.status).toBe(409);
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("rejects open redirect targets in /auth/callback and falls back safely", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({
      data: { user: { id: "u-student" } },
      error: null,
    });
    mocks.ensureStudentProfileFromAuthUser.mockResolvedValue({
      id: "u-student",
      role: "student",
      approval_status: "pending",
    });

    const res = await callbackGet(
      new Request(
        "http://localhost:3000/auth/callback?code=pkce-code&next=https://evil.example/steal"
      )
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/student/profile");
  });

  it("throws 500 without false approval when profiles sync fails during reviewStudentVerification", async () => {
    const adminId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const studentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    mocks.profileMaybeSingle.mockResolvedValue({
      data: { id: studentId, role: "student", approval_status: "pending" },
      error: null,
    });
    mocks.verificationMaybeSingle.mockResolvedValue({
      data: {
        id: "ver-1",
        student_id: studentId,
        decision: "pending",
        reviewed_by: null,
        reviewed_at: null,
        rejection_reason: null,
      },
      error: null,
    });
    mocks.verificationUpdateSingle.mockResolvedValue({
      data: {
        id: "ver-1",
        student_id: studentId,
        decision: "approved",
      },
      error: null,
    });
    mocks.profileUpdateEq.mockResolvedValue({ error: { message: "simulated db error" } });

    await expect(
      reviewStudentVerification({
        adminId,
        studentUserId: studentId,
        decision: "approved",
      })
    ).rejects.toMatchObject({ statusCode: 500 });

    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
  });
});
