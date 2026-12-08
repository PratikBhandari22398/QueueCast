import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors/app-error";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const rbacState = vi.hoisted(() => ({
  session: null as null | {
    authUser: { id: string };
    profile: {
      id: string;
      role: "student" | "staff" | "admin";
      approval_status: "pending" | "approved" | "rejected";
      full_name: string;
      college_email: string;
      created_at: string;
    };
  },
  assignedQueues: new Set<string>(),
}));

const staffServiceMocks = vi.hoisted(() => ({
  listStaffAssignedQueues: vi.fn(async () => []),
  getStaffQueueDetail: vi.fn(),
  callNextTicketForStaff: vi.fn(),
  completeTicketForStaff: vi.fn(),
  skipTicketForStaff: vi.fn(),
}));

const ticketServiceMocks = vi.hoisted(() => ({
  rejoinFromSkippedTicket: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getServerSessionContext: vi.fn(async () => rbacState.session),
  getAuthenticatedSupabaseUser: vi.fn(async () => rbacState.session?.authUser ?? null),
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === "staff_assignments") {
        return {
          select: vi.fn(() => {
            let staffId: string | undefined;
            let queueId: string | undefined;
            const chain = {
              eq: vi.fn((col: string, val: string) => {
                if (col === "staff_id") staffId = val;
                if (col === "queue_id") queueId = val;
                return chain;
              }),
              maybeSingle: vi.fn(async () => ({
                data: rbacState.assignedQueues.has(`${staffId}:${queueId}`)
                  ? { id: "assign-1" }
                  : null,
                error: null,
              })),
            };
            return chain;
          }),
        };
      }
      return {};
    }),
  })),
}));

vi.mock("@/services/staff.service", () => staffServiceMocks);
vi.mock("@/services/ticket.service", () => ticketServiceMocks);
vi.mock("@/services/queue.service", () => ({
  listEligibleStaffMembers: vi.fn(async () => []),
  assignStaffToQueue: vi.fn(),
  unassignStaffFromQueue: vi.fn(),
}));

import { GET as adminStaffGet } from "@/app/api/v1/admin/staff/route";
import { POST as assignStaffPost } from "@/app/api/v1/admin/queues/[queueId]/staff/route";
import { DELETE as unassignStaffDelete } from "@/app/api/v1/admin/queues/[queueId]/staff/[staffId]/route";
import { GET as staffQueuesGet } from "@/app/api/v1/staff/queues/route";
import { GET as staffQueueDetailGet } from "@/app/api/v1/staff/queues/[queueId]/route";
import { POST as callNextPost } from "@/app/api/v1/staff/queues/[queueId]/call-next/route";
import { POST as completeTicketPost } from "@/app/api/v1/staff/tickets/[ticketId]/complete/route";
import { POST as skipTicketPost } from "@/app/api/v1/staff/tickets/[ticketId]/skip/route";
import { POST as rejoinTicketPost } from "@/app/api/v1/students/me/tickets/[ticketId]/rejoin/route";

const OTHER_QUEUE = "11111111-1111-4111-8111-111111111111";
const OTHER_TICKET = "22222222-2222-4222-8222-222222222222";
const STAFF_ID = "33333333-3333-4333-8333-333333333333";

function setRole(
  id: string,
  role: "student" | "staff" | "admin",
  approvalStatus: "pending" | "approved" | "rejected" = "approved"
) {
  rbacState.session = {
    authUser: { id },
    profile: {
      id,
      role,
      approval_status: approvalStatus,
      full_name: `${role}-${id}`,
      college_email: `${id}@college.edu`,
      created_at: new Date().toISOString(),
    },
  };
}

describe("Phase 4 Staff RBAC, Queue Scoping & Rejoin IDOR Prevention", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rbacState.session = null;
    rbacState.assignedQueues.clear();
    resetRateLimitsForTest();
  });

  it("denies unauthenticated access (401) across staff, assignment, and rejoin endpoints", async () => {
    const responses = await Promise.all([
      adminStaffGet(),
      assignStaffPost(
        new Request("http://localhost:3000", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staffId: STAFF_ID }),
        }),
        { params: Promise.resolve({ queueId: OTHER_QUEUE }) }
      ),
      staffQueuesGet(),
      staffQueueDetailGet(new Request("http://localhost:3000"), {
        params: Promise.resolve({ queueId: OTHER_QUEUE }),
      }),
      callNextPost(new Request("http://localhost:3000", { method: "POST" }), {
        params: Promise.resolve({ queueId: OTHER_QUEUE }),
      }),
      completeTicketPost(new Request("http://localhost:3000", { method: "POST" }), {
        params: Promise.resolve({ ticketId: OTHER_TICKET }),
      }),
      skipTicketPost(new Request("http://localhost:3000", { method: "POST" }), {
        params: Promise.resolve({ ticketId: OTHER_TICKET }),
      }),
      rejoinTicketPost(new Request("http://localhost:3000", { method: "POST" }), {
        params: Promise.resolve({ ticketId: OTHER_TICKET }),
      }),
    ]);

    for (const r of responses) {
      expect(r.status).toBe(401);
    }
  });

  it("blocks unassigned staff (403) from viewing or mutating another queue or its tickets", async () => {
    setRole(STAFF_ID, "staff");
    // STAFF_ID is NOT assigned to OTHER_QUEUE

    const detailRes = await staffQueueDetailGet(new Request("http://localhost:3000"), {
      params: Promise.resolve({ queueId: OTHER_QUEUE }),
    });
    const callRes = await callNextPost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId: OTHER_QUEUE }),
    });
    expect(detailRes.status).toBe(403);
    expect(callRes.status).toBe(403);

    staffServiceMocks.completeTicketForStaff.mockRejectedValue(
      new AppError("You are not assigned to manage this queue.", 403, "FORBIDDEN")
    );
    staffServiceMocks.skipTicketForStaff.mockRejectedValue(
      new AppError("You are not assigned to manage this queue.", 403, "FORBIDDEN")
    );

    const completeRes = await completeTicketPost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ ticketId: OTHER_TICKET }) }
    );
    const skipRes = await skipTicketPost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ ticketId: OTHER_TICKET }),
    });
    expect(completeRes.status).toBe(403);
    expect(skipRes.status).toBe(403);
  });

  it("prevents staff and students from calling admin staff-assignment endpoints (403)", async () => {
    for (const role of ["staff", "student"] as const) {
      setRole(`user-${role}`, role);

      const listRes = await adminStaffGet();
      const assignRes = await assignStaffPost(
        new Request("http://localhost:3000", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staffId: STAFF_ID }),
        }),
        { params: Promise.resolve({ queueId: OTHER_QUEUE }) }
      );
      const unassignRes = await unassignStaffDelete(
        new Request("http://localhost:3000", { method: "DELETE" }),
        { params: Promise.resolve({ queueId: OTHER_QUEUE, staffId: STAFF_ID }) }
      );

      expect(listRes.status).toBe(403);
      expect(assignRes.status).toBe(403);
      expect(unassignRes.status).toBe(403);
    }
  });

  it("blocks students from staff endpoints and prevents cross-student rejoin IDOR & pending/rejected rejoin", async () => {
    setRole("stu-approved", "student", "approved");
    const staffListByStudent = await staffQueuesGet();
    expect(staffListByStudent.status).toBe(403);

    ticketServiceMocks.rejoinFromSkippedTicket.mockRejectedValue(
      new AppError("Skipped ticket not found.", 404, "NOT_FOUND")
    );
    const idorRejoin = await rejoinTicketPost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ ticketId: OTHER_TICKET }) }
    );
    expect(idorRejoin.status).toBe(404);

    for (const status of ["pending", "rejected"] as const) {
      setRole(`stu-${status}`, "student", status);
      const blockedRejoin = await rejoinTicketPost(
        new Request("http://localhost:3000", { method: "POST" }),
        { params: Promise.resolve({ ticketId: OTHER_TICKET }) }
      );
      expect(blockedRejoin.status).toBe(403);
    }
  });
});
