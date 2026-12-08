import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors/app-error";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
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
}));

const serviceMocks = vi.hoisted(() => ({
  getTicketPositionForActor: vi.fn(),
  markNotificationAsRead: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getServerSessionContext: vi.fn(async () => state.session),
  getAuthenticatedSupabaseUser: vi.fn(async () => state.session?.authUser ?? null),
}));

vi.mock("@/services/queue.service", () => ({
  listAdminQueues: vi.fn(async () => []),
  createQueue: vi.fn(),
  updateQueue: vi.fn(),
  setQueueActiveState: vi.fn(),
  listActiveQueuesForApprovedStudent: vi.fn(async () => []),
}));

vi.mock("@/services/ticket.service", () => ({
  joinQueueAtomic: vi.fn(),
  getStudentActiveTickets: vi.fn(async () => []),
  getStudentTicketHistory: vi.fn(async () => ({ items: [], total: 0, page: 1, limit: 20 })),
  getTicketPositionForActor: serviceMocks.getTicketPositionForActor,
}));

vi.mock("@/services/notification.service", () => ({
  listUserNotifications: vi.fn(async () => ({
    items: [],
    total: 0,
    unreadCount: 0,
    page: 1,
    limit: 20,
  })),
  markNotificationAsRead: serviceMocks.markNotificationAsRead,
}));

import { GET as adminQueuesGet, POST as adminQueuesPost } from "@/app/api/v1/admin/queues/route";
import { POST as adminQueueActivate } from "@/app/api/v1/admin/queues/[queueId]/activate/route";
import { GET as studentQueuesGet } from "@/app/api/v1/queues/route";
import { POST as joinQueuePost } from "@/app/api/v1/queues/[queueId]/tickets/route";
import { GET as activeTicketsGet } from "@/app/api/v1/students/me/tickets/active/route";
import { GET as ticketPosGet } from "@/app/api/v1/tickets/[ticketId]/position/route";
import { GET as notificationsGet } from "@/app/api/v1/notifications/route";
import { PATCH as notificationReadPatch } from "@/app/api/v1/notifications/[notificationId]/read/route";

const VALID_QUEUE_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_TICKET_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_NOTE_ID = "33333333-3333-4333-8333-333333333333";

function setSession(
  id: string,
  role: "student" | "staff" | "admin",
  approvalStatus: "pending" | "approved" | "rejected"
) {
  state.session = {
    authUser: { id },
    profile: {
      id,
      role,
      approval_status: approvalStatus,
      full_name: `${role}-${approvalStatus}`,
      college_email: `${id}@college.edu`,
      created_at: new Date().toISOString(),
    },
  };
}

describe("Phase 3 Queue RBAC & IDOR Prevention", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.session = null;
    resetRateLimitsForTest();
  });

  it("blocks unauthenticated callers (401) across queue, ticket, and notification endpoints", async () => {
    const res = await Promise.all([
      adminQueuesGet(),
      studentQueuesGet(),
      joinQueuePost(new Request("http://localhost:3000", { method: "POST" }), {
        params: Promise.resolve({ queueId: VALID_QUEUE_ID }),
      }),
      activeTicketsGet(),
      ticketPosGet(new Request("http://localhost:3000"), {
        params: Promise.resolve({ ticketId: OTHER_TICKET_ID }),
      }),
      notificationsGet(new Request("http://localhost:3000/api/v1/notifications")),
    ]);

    for (const item of res) {
      expect(item.status).toBe(401);
    }
  });

  it("blocks pending and rejected students (403) from active queues and joining queues", async () => {
    for (const status of ["pending", "rejected"] as const) {
      setSession(`stu-${status}`, "student", status);

      const listRes = await studentQueuesGet();
      const joinRes = await joinQueuePost(
        new Request("http://localhost:3000", { method: "POST" }),
        { params: Promise.resolve({ queueId: VALID_QUEUE_ID }) }
      );
      const activeRes = await activeTicketsGet();

      expect(listRes.status).toBe(403);
      expect(joinRes.status).toBe(403);
      expect(activeRes.status).toBe(403);
    }
  });

  it("blocks students and office staff from admin queue management endpoints (403)", async () => {
    for (const role of ["student", "staff"] as const) {
      setSession(`user-${role}`, role, "approved");

      const listRes = await adminQueuesGet();
      const createRes = await adminQueuesPost(
        new Request("http://localhost:3000/api/v1/admin/queues", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Unauthorized Queue",
            officeName: "Main",
            ticketPrefix: "UNQ",
          }),
        })
      );
      const activateRes = await adminQueueActivate(
        new Request("http://localhost:3000", { method: "POST" }),
        { params: Promise.resolve({ queueId: VALID_QUEUE_ID }) }
      );

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
      expect(activateRes.status).toBe(403);
    }
  });

  it("blocks non-student accounts (staff/admin) from joining queues as students (403)", async () => {
    for (const role of ["staff", "admin"] as const) {
      setSession(`user-${role}`, role, "approved");

      const joinRes = await joinQueuePost(
        new Request("http://localhost:3000", { method: "POST" }),
        { params: Promise.resolve({ queueId: VALID_QUEUE_ID }) }
      );
      expect(joinRes.status).toBe(403);
    }
  });

  it("prevents IDOR access to another student's ticket position and notifications", async () => {
    setSession("student-b", "student", "approved");

    serviceMocks.getTicketPositionForActor.mockRejectedValue(
      new AppError("You are not permitted to access this queue operation.", 403, "FORBIDDEN")
    );
    const posRes = await ticketPosGet(new Request("http://localhost:3000"), {
      params: Promise.resolve({ ticketId: OTHER_TICKET_ID }),
    });
    expect(posRes.status).toBe(403);

    serviceMocks.markNotificationAsRead.mockRejectedValue(
      new AppError("Notification not found.", 404, "NOT_FOUND")
    );
    const noteRes = await notificationReadPatch(
      new Request("http://localhost:3000", { method: "PATCH" }),
      { params: Promise.resolve({ notificationId: OTHER_NOTE_ID }) }
    );
    expect(noteRes.status).toBe(404);
  });

  it("validates UUID path parameters and rejects mass-assignment fields on queue creation", async () => {
    setSession("admin-1", "admin", "approved");

    const badUuidJoin = await adminQueueActivate(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ queueId: "not-a-uuid" }) }
    );
    expect(badUuidJoin.status).toBe(422);

    const massAssign = await adminQueuesPost(
      new Request("http://localhost:3000/api/v1/admin/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Valid Name",
          officeName: "Block A",
          ticketPrefix: "VAL",
          created_by: "spoofed-id",
        }),
      })
    );
    expect(massAssign.status).toBe(422);
  });
});
