import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const sim = vi.hoisted(() => ({
  actorId: null as string | null,
  profiles: [] as Array<{
    id: string;
    full_name: string;
    college_email: string;
    role: "student" | "staff" | "admin";
    approval_status: "pending" | "approved" | "rejected";
    created_at: string;
  }>,
  verifications: [] as Array<{
    student_id: string;
    decision: "pending" | "approved" | "rejected";
  }>,
  tickets: [] as Array<{
    id: string;
    queue_id: string;
    student_id: string;
    ticket_code: string;
    sequence_number: number;
    status: "waiting" | "called" | "completed" | "skipped";
    created_at: string;
    called_at: string | null;
    completed_at: string | null;
    skipped_at: string | null;
  }>,
  notifications: [] as Array<{
    id: string;
    user_id: string;
    ticket_id: string;
    queue_id: string;
    type: "two_ahead" | "called" | "completed" | "skipped";
    message: string;
    is_read: boolean;
    created_at: string;
  }>,
  auditEvents: [] as Array<{ action: string; targetId?: string | null }>,
}));

vi.mock("@/services/audit.service", () => ({
  recordAuditEvent: vi.fn(async (evt: { action: string; targetId?: string | null }) => {
    sim.auditEvents.push(evt);
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  getServerSessionContext: vi.fn(async () => {
    const profile = sim.profiles.find((p) => p.id === sim.actorId);
    if (!profile) return null;
    return {
      authUser: { id: profile.id },
      profile: { ...profile, updated_at: profile.created_at },
    };
  }),
  getAuthenticatedSupabaseUser: vi.fn(async () => (sim.actorId ? { id: sim.actorId } : null)),
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === "queue_tickets") {
        return {
          select: vi.fn(() => {
            let studentId: string | undefined;
            let status: string | undefined;
            const filtered = () =>
              sim.tickets.filter(
                (t) =>
                  (studentId === undefined || t.student_id === studentId) &&
                  (status === undefined || t.status === status)
              );
            const chain = {
              eq: vi.fn((col: string, val: string) => {
                if (col === "student_id") studentId = val;
                if (col === "status") status = val;
                return chain;
              }),
              order: vi.fn(() => ({
                range: vi.fn(async (from: number, to: number) => {
                  const list = filtered();
                  return { data: list.slice(from, to + 1), count: list.length, error: null };
                }),
              })),
            };
            return chain;
          }),
        };
      }

      if (table === "queues") {
        return {
          select: vi.fn(() => ({
            in: vi.fn(async (_c: string, ids: string[]) => ({
              data: ids.map((id) => ({ id, name: "Registrar Desk", office_name: "Block A" })),
              error: null,
            })),
          })),
        };
      }

      if (table === "notifications") {
        return {
          update: vi.fn((payload: { is_read: boolean }) => {
            let userId: string | undefined;
            let isReadFilter: boolean | undefined;
            const chain = {
              eq: vi.fn((col: string, val: unknown) => {
                if (col === "user_id") userId = String(val);
                if (col === "is_read") isReadFilter = Boolean(val);
                return chain;
              }),
              select: vi.fn(async () => {
                const updated = sim.notifications.filter(
                  (n) =>
                    n.user_id === userId &&
                    (isReadFilter === undefined || n.is_read === isReadFilter)
                );
                for (const item of updated) {
                  item.is_read = payload.is_read;
                }
                return { data: updated.map((u) => ({ id: u.id })), error: null };
              }),
            };
            return chain;
          }),
        };
      }

      if (table === "profiles") {
        return {
          select: vi.fn(() => {
            let eqId: string | undefined;
            let eqRole: string | undefined;
            const matches = () =>
              sim.profiles.filter(
                (p) =>
                  (eqId === undefined || p.id === eqId) &&
                  (eqRole === undefined || p.role === eqRole)
              );
            const chain = {
              eq: vi.fn((col: string, val: string) => {
                if (col === "id") eqId = val;
                if (col === "role") eqRole = val;
                return chain;
              }),
              order: vi.fn(() => ({
                range: vi.fn(async (from: number, to: number) => {
                  const list = matches();
                  return { data: list.slice(from, to + 1), count: list.length, error: null };
                }),
              })),
              maybeSingle: vi.fn(async () => ({ data: matches()[0] ?? null, error: null })),
            };
            return chain;
          }),
          update: vi.fn(
            (payload: {
              role?: "student" | "staff";
              approval_status?: "pending" | "approved" | "rejected";
            }) => ({
              eq: vi.fn((_c: string, id: string) => ({
                select: vi.fn(() => ({
                  single: vi.fn(async () => {
                    const row = sim.profiles.find((p) => p.id === id);
                    if (!row) return { data: null, error: { code: "P0002" } };
                    Object.assign(row, payload);
                    return { data: row, error: null };
                  }),
                })),
              })),
            })
          ),
        };
      }

      if (table === "student_verifications") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn((_c: string, studentId: string) => ({
              maybeSingle: vi.fn(async () => ({
                data: sim.verifications.find((v) => v.student_id === studentId) ?? null,
                error: null,
              })),
            })),
          })),
        };
      }

      return {};
    }),
  })),
}));

import { GET as historyGet } from "@/app/api/v1/students/me/tickets/route";
import { POST as readAllPost } from "@/app/api/v1/notifications/read-all/route";
import { GET as adminUsersGet } from "@/app/api/v1/admin/users/route";
import { PATCH as adminUserRolePatch } from "@/app/api/v1/admin/users/[userId]/route";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_ADMIN_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const STU_A = "11111111-1111-4111-8111-111111111111";
const STU_B = "22222222-2222-4222-8222-222222222222";

describe("Phase 5 History Pagination, Bulk Notification Read & Staff Onboarding", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
    sim.auditEvents = [];
    sim.profiles = [
      {
        id: ADMIN_ID,
        full_name: "Primary Admin",
        college_email: "admin@college.edu",
        role: "admin",
        approval_status: "approved",
        created_at: new Date().toISOString(),
      },
      {
        id: OTHER_ADMIN_ID,
        full_name: "Secondary Admin",
        college_email: "admin2@college.edu",
        role: "admin",
        approval_status: "approved",
        created_at: new Date().toISOString(),
      },
      {
        id: STU_A,
        full_name: "Student Alpha",
        college_email: "alpha@college.edu",
        role: "student",
        approval_status: "approved",
        created_at: new Date().toISOString(),
      },
      {
        id: STU_B,
        full_name: "Student Beta",
        college_email: "beta@college.edu",
        role: "student",
        approval_status: "approved",
        created_at: new Date().toISOString(),
      },
    ];
    sim.verifications = [
      { student_id: STU_A, decision: "approved" },
      { student_id: STU_B, decision: "pending" },
    ];
    sim.tickets = [
      {
        id: "t1",
        queue_id: "q1",
        student_id: STU_A,
        ticket_code: "REG-001",
        sequence_number: 1,
        status: "completed",
        created_at: "2026-12-07T10:00:00Z",
        called_at: "2026-12-07T10:05:00Z",
        completed_at: "2026-12-07T10:10:00Z",
        skipped_at: null,
      },
      {
        id: "t2",
        queue_id: "q1",
        student_id: STU_A,
        ticket_code: "REG-002",
        sequence_number: 2,
        status: "skipped",
        created_at: "2026-12-07T10:15:00Z",
        called_at: "2026-12-07T10:20:00Z",
        completed_at: null,
        skipped_at: "2026-12-07T10:25:00Z",
      },
      {
        id: "t3",
        queue_id: "q1",
        student_id: STU_B,
        ticket_code: "REG-003",
        sequence_number: 3,
        status: "completed",
        created_at: "2026-12-07T10:30:00Z",
        called_at: null,
        completed_at: "2026-12-07T10:35:00Z",
        skipped_at: null,
      },
    ];
    sim.notifications = [
      {
        id: "n1",
        user_id: STU_A,
        ticket_id: "t1",
        queue_id: "q1",
        type: "two_ahead",
        message: "Two ahead",
        is_read: false,
        created_at: "2026-12-07T10:00:00Z",
      },
      {
        id: "n2",
        user_id: STU_B,
        ticket_id: "t3",
        queue_id: "q1",
        type: "completed",
        message: "Completed",
        is_read: false,
        created_at: "2026-12-07T10:35:00Z",
      },
    ];
  });

  it("returns only the authenticated student's own paginated & status-filtered ticket history", async () => {
    sim.actorId = STU_A;

    const page1 = await historyGet(
      new Request("http://localhost:3000/api/v1/students/me/tickets?page=1&limit=1")
    );
    expect(page1.status).toBe(200);
    const p1Json = (await page1.json()) as {
      data: { items: Array<{ ticketCode: string }>; total: number; page: number; limit: number };
    };
    expect(p1Json.data.total).toBe(2);
    expect(p1Json.data.items).toHaveLength(1);
    expect(p1Json.data.items[0]?.ticketCode).toBe("REG-001");

    const skippedOnly = await historyGet(
      new Request("http://localhost:3000/api/v1/students/me/tickets?status=skipped")
    );
    const skJson = (await skippedOnly.json()) as {
      data: { items: Array<{ ticketCode: string }>; total: number };
    };
    expect(skJson.data.total).toBe(1);
    expect(skJson.data.items[0]?.ticketCode).toBe("REG-002");
  });

  it("marks only the caller's own unread notifications as read on read-all", async () => {
    sim.actorId = STU_A;
    const res = await readAllPost();
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: { updatedCount: number } };
    expect(json.data.updatedCount).toBe(1);
    expect(sim.notifications.find((n) => n.id === "n1")?.is_read).toBe(true);
    // Student B's unread notification remains untouched
    expect(sim.notifications.find((n) => n.id === "n2")?.is_read).toBe(false);
  });

  it("supports admin staff onboarding while blocking self-role-change, admin modification, and non-admins", async () => {
    sim.actorId = STU_A;
    expect(
      (await adminUsersGet(new Request("http://localhost:3000/api/v1/admin/users"))).status
    ).toBe(403);

    sim.actorId = ADMIN_ID;
    const listRes = await adminUsersGet(new Request("http://localhost:3000/api/v1/admin/users"));
    expect(listRes.status).toBe(200);

    // Block self-modification -> 403
    const selfPatch = await adminUserRolePatch(
      new Request("http://localhost:3000", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "staff" }),
      }),
      { params: Promise.resolve({ userId: ADMIN_ID }) }
    );
    expect(selfPatch.status).toBe(403);

    // Block modifying another admin -> 403
    const otherAdminPatch = await adminUserRolePatch(
      new Request("http://localhost:3000", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "staff" }),
      }),
      { params: Promise.resolve({ userId: OTHER_ADMIN_ID }) }
    );
    expect(otherAdminPatch.status).toBe(403);

    // Promote Student B (pending verification) to Office Staff -> 200 + audit event, preserves pending verification
    const promoteRes = await adminUserRolePatch(
      new Request("http://localhost:3000", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "staff" }),
      }),
      { params: Promise.resolve({ userId: STU_B }) }
    );
    expect(promoteRes.status).toBe(200);
    expect(sim.profiles.find((p) => p.id === STU_B)?.role).toBe("staff");
    expect(
      sim.auditEvents.some((e) => e.action === "user_role_updated" && e.targetId === STU_B)
    ).toBe(true);

    // Reverting back to student keeps approval_status synced to student_verifications.decision (pending)
    const revertRes = await adminUserRolePatch(
      new Request("http://localhost:3000", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "student" }),
      }),
      { params: Promise.resolve({ userId: STU_B }) }
    );
    expect(revertRes.status).toBe(200);
    expect(sim.profiles.find((p) => p.id === STU_B)?.role).toBe("student");
    expect(sim.profiles.find((p) => p.id === STU_B)?.approval_status).toBe("pending");
  });
});
