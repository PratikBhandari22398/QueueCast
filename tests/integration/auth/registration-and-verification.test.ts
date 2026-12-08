import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  registerStudentAccount: vi.fn(),
  ensureStudentProfileFromAuthUser: vi.fn(),
  recordAuditEvent: vi.fn(),
  getServerSessionContext: vi.fn(),
  requireAdmin: vi.fn(),
  reviewStudentVerification: vi.fn(),
  listStudentVerifications: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@/services/auth.service", () => ({
  registerStudentAccount: mocks.registerStudentAccount,
  ensureStudentProfileFromAuthUser: mocks.ensureStudentProfileFromAuthUser,
}));

vi.mock("@/services/audit.service", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

vi.mock("@/services/verification.service", () => ({
  reviewStudentVerification: mocks.reviewStudentVerification,
  listStudentVerifications: mocks.listStudentVerifications,
}));

vi.mock("@/lib/auth/session", () => ({
  getServerSessionContext: mocks.getServerSessionContext,
  getAuthenticatedSupabaseUser: vi.fn(),
}));

vi.mock("@/lib/auth/rbac", () => ({
  requireAdmin: mocks.requireAdmin,
  requireStudent: vi.fn(),
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      signOut: mocks.signOut,
      getUser: mocks.getUser,
    },
  })),
}));

import { POST as registerPost } from "@/app/api/v1/auth/register/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as sessionGet } from "@/app/api/v1/auth/session/route";
import { POST as approvePost } from "@/app/api/v1/admin/registrations/[userId]/approve/route";
import { POST as rejectPost } from "@/app/api/v1/admin/registrations/[userId]/reject/route";
import { AppError } from "@/lib/errors/app-error";

describe("Phase 2 Auth & Verification API Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitsForTest();
  });

  it("registers a student with normalized inputs and logs student_registered", async () => {
    mocks.registerStudentAccount.mockResolvedValue({
      userId: "11111111-1111-4111-8111-111111111111",
      role: "student",
      approvalStatus: "pending",
      emailConfirmationRequired: true,
    });

    const req = new Request("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({
        fullName: "Riya Sharma",
        collegeEmail: "Riya.Sharma@College.edu",
        studentIdNumber: "ec2026-0042",
        department: "ECE",
        password: "StrongPassword123!",
      }),
    });

    const res = await registerPost(req);
    const json = (await res.json()) as {
      success: boolean;
      data: { role: string; approvalStatus: string };
    };

    expect(res.status).toBe(201);
    expect(json.success).toBe(true);
    expect(json.data.role).toBe("student");
    expect(json.data.approvalStatus).toBe("pending");
    expect(mocks.registerStudentAccount).toHaveBeenCalledWith({
      fullName: "Riya Sharma",
      collegeEmail: "riya.sharma@college.edu",
      studentIdNumber: "EC2026-0042",
      department: "ECE",
      password: "StrongPassword123!",
    });
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "student_registered" })
    );
  });

  it("returns 409 when email or student ID already exists", async () => {
    mocks.registerStudentAccount.mockRejectedValue(
      new AppError("An account with this college email already exists.", 409, "CONFLICT")
    );

    const req = new Request("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: JSON.stringify({
        fullName: "Riya Sharma",
        collegeEmail: "riya@college.edu",
        studentIdNumber: "EC2026-0042",
        password: "StrongPassword123!",
      }),
    });

    const res = await registerPost(req);
    expect(res.status).toBe(409);
  });

  it("enforces login credentials and returns verified profile role redirect", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u-admin" } },
      error: null,
    });
    mocks.ensureStudentProfileFromAuthUser.mockResolvedValue({
      id: "u-admin",
      full_name: "Campus Admin",
      college_email: "admin@college.edu",
      role: "admin",
      approval_status: "approved",
    });

    const req = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.3" },
      body: JSON.stringify({
        collegeEmail: "ADMIN@college.edu",
        password: "ValidPassword123!",
      }),
    });

    const res = await loginPost(req);
    const json = (await res.json()) as {
      success: boolean;
      data: { redirectTo: string; user: { role: string } };
    };

    expect(res.status).toBe(200);
    expect(json.data.redirectTo).toBe("/admin");
    expect(json.data.user.role).toBe("admin");
  });

  it("blocks unconfirmed email login with 403 and bad password with 401", async () => {
    mocks.signInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Email not confirmed" },
    });

    const unconfirmedRes = await loginPost(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.4" },
        body: JSON.stringify({ collegeEmail: "s@college.edu", password: "Password123!" }),
      })
    );
    expect(unconfirmedRes.status).toBe(403);

    mocks.signInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });

    const invalidRes = await loginPost(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.5" },
        body: JSON.stringify({ collegeEmail: "s@college.edu", password: "WrongPassword" }),
      })
    );
    expect(invalidRes.status).toBe(401);
  });

  it("verifies session endpoint and logout invalidation", async () => {
    mocks.getServerSessionContext.mockResolvedValueOnce(null);
    const unauthedSession = await sessionGet();
    expect(unauthedSession.status).toBe(401);

    mocks.getServerSessionContext.mockResolvedValueOnce({
      profile: {
        id: "u-stu",
        full_name: "Student User",
        college_email: "student@college.edu",
        role: "student",
        approval_status: "pending",
      },
    });
    const authedSession = await sessionGet();
    expect(authedSession.status).toBe(200);

    mocks.getUser.mockResolvedValue({ data: { user: { id: "u-stu" } } });
    mocks.signOut.mockResolvedValue({ error: null });
    const logoutRes = await logoutPost();
    expect(logoutRes.status).toBe(200);
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("allows admins to approve or reject pending registrations and prevents self-approval", async () => {
    const adminId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const studentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    mocks.requireAdmin.mockResolvedValue({
      profile: { id: adminId, role: "admin", approval_status: "approved" },
    });
    mocks.reviewStudentVerification.mockResolvedValueOnce({
      id: "ver-1",
      student_id: studentId,
      decision: "approved",
    });

    const approveRes = await approvePost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ userId: studentId }),
    });
    expect(approveRes.status).toBe(200);
    expect(mocks.reviewStudentVerification).toHaveBeenCalledWith({
      adminId,
      studentUserId: studentId,
      decision: "approved",
    });

    mocks.reviewStudentVerification.mockRejectedValueOnce(
      new AppError(
        "Administrators cannot approve or reject their own verification.",
        403,
        "FORBIDDEN"
      )
    );
    const selfApproveRes = await approvePost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ userId: adminId }) }
    );
    expect(selfApproveRes.status).toBe(403);

    mocks.reviewStudentVerification.mockResolvedValueOnce({
      id: "ver-1",
      student_id: studentId,
      decision: "rejected",
      rejection_reason: "Mismatched ID",
    });
    const rejectRes = await rejectPost(
      new Request("http://localhost:3000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Mismatched ID" }),
      }),
      { params: Promise.resolve({ userId: studentId }) }
    );
    expect(rejectRes.status).toBe(200);
  });
});
