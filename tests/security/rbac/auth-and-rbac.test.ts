import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const sessionState = vi.hoisted(() => ({
  current: null as null | {
    authUser: { id: string };
    profile: {
      id: string;
      full_name: string;
      college_email: string;
      role: "student" | "staff" | "admin";
      approval_status: "pending" | "approved" | "rejected";
      created_at: string;
    };
  },
}));

vi.mock("@/lib/auth/session", () => ({
  getServerSessionContext: vi.fn(async () => sessionState.current),
  getAuthenticatedSupabaseUser: vi.fn(async () => sessionState.current?.authUser ?? null),
}));

vi.mock("@/services/verification.service", () => ({
  listStudentVerifications: vi.fn(async () => ({ items: [], total: 0, page: 1, limit: 20 })),
  reviewStudentVerification: vi.fn(),
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: vi.fn(),
  })),
}));

import { GET as adminListGet } from "@/app/api/v1/admin/registrations/route";
import { POST as adminApprovePost } from "@/app/api/v1/admin/registrations/[userId]/approve/route";
import { POST as adminRejectPost } from "@/app/api/v1/admin/registrations/[userId]/reject/route";
import { GET as studentMeGet, PATCH as studentMePatch } from "@/app/api/v1/students/me/route";
import { GET as studentVerGet } from "@/app/api/v1/students/me/verification/route";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Phase 2 RBAC & API Security Boundaries", () => {
  beforeEach(() => {
    sessionState.current = null;
    resetRateLimitsForTest();
  });

  it("denies unauthenticated access (401) across protected student and admin routes", async () => {
    const res1 = await adminListGet(
      new Request("http://localhost:3000/api/v1/admin/registrations")
    );
    const res2 = await adminApprovePost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ userId: VALID_UUID }),
    });
    const res3 = await studentMeGet();
    const res4 = await studentVerGet();

    expect(res1.status).toBe(401);
    expect(res2.status).toBe(401);
    expect(res3.status).toBe(401);
    expect(res4.status).toBe(401);
  });

  it("blocks students and office staff from admin verification endpoints (403)", async () => {
    sessionState.current = {
      authUser: { id: "u-student" },
      profile: {
        id: "u-student",
        full_name: "Pending Student",
        college_email: "student@college.edu",
        role: "student",
        approval_status: "pending",
        created_at: new Date().toISOString(),
      },
    };

    const studentAdminList = await adminListGet(
      new Request("http://localhost:3000/api/v1/admin/registrations")
    );
    const studentApprove = await adminApprovePost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ userId: VALID_UUID }) }
    );
    const studentReject = await adminRejectPost(
      new Request("http://localhost:3000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Unauthorized attempt" }),
      }),
      { params: Promise.resolve({ userId: VALID_UUID }) }
    );

    expect(studentAdminList.status).toBe(403);
    expect(studentApprove.status).toBe(403);
    expect(studentReject.status).toBe(403);

    sessionState.current = {
      authUser: { id: "u-staff" },
      profile: {
        id: "u-staff",
        full_name: "Counter Staff",
        college_email: "staff@college.edu",
        role: "staff",
        approval_status: "approved",
        created_at: new Date().toISOString(),
      },
    };

    const staffAdminList = await adminListGet(
      new Request("http://localhost:3000/api/v1/admin/registrations")
    );
    const staffStudentMe = await studentMeGet();

    expect(staffAdminList.status).toBe(403);
    expect(staffStudentMe.status).toBe(403);
  });

  it("rejects mass-assignment attempts on PATCH /api/v1/students/me with 422", async () => {
    sessionState.current = {
      authUser: { id: "u-student" },
      profile: {
        id: "u-student",
        full_name: "Student User",
        college_email: "student@college.edu",
        role: "student",
        approval_status: "pending",
        created_at: new Date().toISOString(),
      },
    };

    const res = await studentMePatch(
      new Request("http://localhost:3000/api/v1/students/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Updated Name",
          role: "admin",
          approvalStatus: "approved",
        }),
      })
    );

    expect(res.status).toBe(422);
  });

  it("validates UUID path parameters on admin approval endpoints (422)", async () => {
    sessionState.current = {
      authUser: { id: "u-admin" },
      profile: {
        id: "u-admin",
        full_name: "Admin User",
        college_email: "admin@college.edu",
        role: "admin",
        approval_status: "approved",
        created_at: new Date().toISOString(),
      },
    };

    const res = await adminApprovePost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ userId: "not-a-valid-uuid" }),
    });
    expect(res.status).toBe(422);
  });
});
