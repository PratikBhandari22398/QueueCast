import { beforeEach, describe, expect, it } from "vitest";
import {
  assertApprovedStudent,
  assertAuthenticatedPrincipal,
  assertRoleAllowed,
  getDashboardPathForRole,
  sanitizeRedirectPath,
} from "@/lib/auth/guards";
import { AppError } from "@/lib/errors/app-error";
import { checkRateLimit, resetRateLimitsForTest } from "@/lib/rate-limit";
import {
  loginSchema,
  registerSchema,
  rejectVerificationSchema,
  updateProfileSchema,
} from "@/lib/validation/auth";

describe("Phase 2 Validation Schemas", () => {
  it("normalizes collegeEmail and studentIdNumber on registration", () => {
    const parsed = registerSchema.parse({
      fullName: "  Aarav Mehta  ",
      collegeEmail: "  Aarav.Mehta@College.EDU ",
      studentIdNumber: "  cs2026-0142 ",
      department: "   ",
      password: "StrongPassword123!",
    });

    expect(parsed.fullName).toBe("Aarav Mehta");
    expect(parsed.collegeEmail).toBe("aarav.mehta@college.edu");
    expect(parsed.studentIdNumber).toBe("CS2026-0142");
    expect(parsed.department).toBeUndefined();
  });

  it("rejects privileged role or approval fields injected in registration payload", () => {
    expect(() =>
      registerSchema.parse({
        fullName: "Sneha Nair",
        collegeEmail: "sneha@college.edu",
        studentIdNumber: "CS2026-0199",
        password: "StrongPassword123!",
        role: "admin",
      })
    ).toThrow();

    expect(() =>
      registerSchema.parse({
        fullName: "Sneha Nair",
        collegeEmail: "sneha@college.edu",
        studentIdNumber: "CS2026-0199",
        password: "StrongPassword123!",
        approvalStatus: "approved",
      })
    ).toThrow();
  });

  it("rejects mass-assignment fields on student profile update", () => {
    expect(() =>
      updateProfileSchema.parse({
        fullName: "Valid Name",
        role: "admin",
      })
    ).toThrow();

    expect(() =>
      updateProfileSchema.parse({
        fullName: "Valid Name",
        approval_status: "approved",
      })
    ).toThrow();
  });

  it("enforces login email normalization and non-empty rejection reason", () => {
    const login = loginSchema.parse({
      collegeEmail: "  USER@College.Edu ",
      password: "Password123",
    });
    expect(login.collegeEmail).toBe("user@college.edu");

    expect(() => rejectVerificationSchema.parse({ reason: "no" })).toThrow();
    expect(rejectVerificationSchema.parse({ reason: "  Invalid ID card photo  " }).reason).toBe(
      "Invalid ID card photo"
    );
  });
});

describe("Phase 2 RBAC Guards & Redirect Sanitization", () => {
  it("throws 401 when session context is missing", () => {
    expect(() => assertAuthenticatedPrincipal(null)).toThrowError(AppError);
    try {
      assertAuthenticatedPrincipal(null);
    } catch (error) {
      expect((error as AppError).statusCode).toBe(401);
    }
  });

  it("enforces role allowlists with 403 Forbidden", () => {
    const studentCtx = {
      profile: { id: "u1", role: "student" as const, approval_status: "approved" as const },
    };

    expect(assertRoleAllowed(studentCtx, ["student"])).toBe(studentCtx);
    try {
      assertRoleAllowed(studentCtx, ["admin"]);
      throw new Error("Expected assertRoleAllowed to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(403);
    }
  });

  it("blocks pending and rejected students from approved-only student features", () => {
    const pendingCtx = {
      profile: { id: "u1", role: "student" as const, approval_status: "pending" as const },
    };
    const rejectedCtx = {
      profile: { id: "u2", role: "student" as const, approval_status: "rejected" as const },
    };
    const approvedCtx = {
      profile: { id: "u3", role: "student" as const, approval_status: "approved" as const },
    };

    expect(() => assertApprovedStudent(pendingCtx)).toThrow(/pending administrator approval/i);
    expect(() => assertApprovedStudent(rejectedCtx)).toThrow(/rejected/i);
    expect(assertApprovedStudent(approvedCtx)).toBe(approvedCtx);
  });

  it("prevents open redirects and resolves role dashboard routes", () => {
    expect(sanitizeRedirectPath("https://evil.example/phish", "/student")).toBe("/student");
    expect(sanitizeRedirectPath("//evil.example/phish", "/student")).toBe("/student");
    expect(sanitizeRedirectPath("/\\evil", "/student")).toBe("/student");
    expect(sanitizeRedirectPath("/student/profile", "/student")).toBe("/student/profile");

    expect(getDashboardPathForRole("admin")).toBe("/admin");
    expect(getDashboardPathForRole("staff")).toBe("/staff");
    expect(getDashboardPathForRole("student")).toBe("/student");
  });
});

describe("Phase 2 Rate Limiter", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("permits requests within threshold, blocks overflow, and resets after window", () => {
    const now = 1_000_000;
    expect(checkRateLimit("auth:login:1.2.3.4", 2, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit("auth:login:1.2.3.4", 2, 60_000, now + 1_000).allowed).toBe(true);

    const blocked = checkRateLimit("auth:login:1.2.3.4", 2, 60_000, now + 2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const afterWindow = checkRateLimit("auth:login:1.2.3.4", 2, 60_000, now + 61_000);
    expect(afterWindow.allowed).toBe(true);
  });
});
