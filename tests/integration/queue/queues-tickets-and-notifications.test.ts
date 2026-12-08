import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

type Role = "student" | "staff" | "admin";
type ApprovalStatus = "pending" | "approved" | "rejected";
type TicketStatus = "waiting" | "called" | "completed" | "skipped";

interface SimQueue {
  id: string;
  name: string;
  office_name: string;
  description: string | null;
  ticket_prefix: string;
  is_active: boolean;
  next_sequence_number: number;
  current_ticket_id: string | null;
  current_ticket_code: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface SimTicket {
  id: string;
  queue_id: string;
  student_id: string;
  ticket_code: string;
  sequence_number: number;
  status: TicketStatus;
  created_at: string;
  called_at: string | null;
  completed_at: string | null;
  skipped_at: string | null;
  processed_by: string | null;
}

interface SimNotification {
  id: string;
  user_id: string;
  ticket_id: string;
  queue_id: string;
  type: "two_ahead" | "called" | "completed" | "skipped";
  message: string;
  is_read: boolean;
  created_at: string;
}

const simState = vi.hoisted(() => ({
  actor: null as null | {
    id: string;
    role: Role;
    approval_status: ApprovalStatus;
    full_name: string;
    college_email: string;
  },
  queues: [] as SimQueue[],
  tickets: [] as SimTicket[],
  notifications: [] as SimNotification[],
  staffAssignments: [] as Array<{ queue_id: string; staff_id: string }>,
  joinLocks: new Set<string>(),
  seqUuid: 1,
}));

function nextUuid(prefix: string): string {
  const n = simState.seqUuid++;
  return `${prefix.padEnd(8, "0").slice(0, 8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

vi.mock("@/services/audit.service", () => ({
  recordAuditEvent: vi.fn(async () => undefined),
}));

vi.mock("@/lib/env/server", () => ({
  hasSupabaseAdminSecret: vi.fn(() => false),
  getServerEnv: vi.fn(() => ({ APP_ENV: "test" })),
}));

vi.mock("@/lib/auth/session", () => ({
  getServerSessionContext: vi.fn(async () =>
    simState.actor
      ? {
          authUser: { id: simState.actor.id },
          profile: {
            ...simState.actor,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        }
      : null
  ),
  getAuthenticatedSupabaseUser: vi.fn(async () =>
    simState.actor ? { id: simState.actor.id } : null
  ),
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: vi.fn(async (fnName: string, args: Record<string, string>) => {
      if (fnName === "join_queue_atomic") {
        const actor = simState.actor;
        if (!actor) return { data: null, error: { code: "28000", message: "UNAUTHORIZED" } };
        if (actor.role !== "student" || actor.approval_status !== "approved") {
          return { data: null, error: { code: "42501", message: "FORBIDDEN" } };
        }
        const queue = simState.queues.find((q) => q.id === args.p_queue_id);
        if (!queue) return { data: null, error: { code: "P0002", message: "NOT_FOUND" } };
        if (!queue.is_active) {
          return {
            data: null,
            error: { code: "23514", message: "CONFLICT: Queue is currently inactive." },
          };
        }

        // Simulate atomic lock serialization across concurrent async calls
        const lockKey = `${queue.id}:${actor.id}`;
        if (simState.joinLocks.has(lockKey)) {
          return {
            data: null,
            error: { code: "23505", message: "CONFLICT: Duplicate active ticket in this queue." },
          };
        }
        simState.joinLocks.add(lockKey);
        await Promise.resolve();

        try {
          const duplicate = simState.tickets.find(
            (t) =>
              t.queue_id === queue.id &&
              t.student_id === actor.id &&
              (t.status === "waiting" || t.status === "called")
          );
          if (duplicate) {
            return {
              data: null,
              error: { code: "23505", message: "CONFLICT: Duplicate active ticket in this queue." },
            };
          }

          const seq = queue.next_sequence_number;
          queue.next_sequence_number += 1;
          const ticket: SimTicket = {
            id: nextUuid("10000000"),
            queue_id: queue.id,
            student_id: actor.id,
            ticket_code: `${queue.ticket_prefix}-${String(seq).padStart(3, "0")}`,
            sequence_number: seq,
            status: "waiting",
            created_at: new Date().toISOString(),
            called_at: null,
            completed_at: null,
            skipped_at: null,
            processed_by: null,
          };
          simState.tickets.push(ticket);

          // Emulate notify_two_ahead_for_queue(p_queue_id): OFFSET 2 LIMIT 1 ordered by sequence_number
          const waitingOrdered = simState.tickets
            .filter((t) => t.queue_id === queue.id && t.status === "waiting")
            .sort((a, b) => a.sequence_number - b.sequence_number);
          const thirdTicket = waitingOrdered[2];
          if (thirdTicket) {
            const exists = simState.notifications.some(
              (n) => n.ticket_id === thirdTicket.id && n.type === "two_ahead"
            );
            if (!exists) {
              simState.notifications.push({
                id: nextUuid("20000000"),
                user_id: thirdTicket.student_id,
                ticket_id: thirdTicket.id,
                queue_id: queue.id,
                type: "two_ahead",
                message: `Two students remain ahead of your ticket ${thirdTicket.ticket_code} for ${queue.name}.`,
                is_read: false,
                created_at: new Date().toISOString(),
              });
            }
          }

          return { data: ticket, error: null };
        } finally {
          simState.joinLocks.delete(lockKey);
        }
      }

      if (fnName === "get_ticket_position_metrics") {
        const actor = simState.actor;
        if (!actor) return { data: null, error: { code: "28000", message: "UNAUTHORIZED" } };
        const ticket = simState.tickets.find((t) => t.id === args.p_ticket_id);
        if (!ticket) return { data: null, error: { code: "P0002", message: "NOT_FOUND" } };
        if (ticket.student_id !== actor.id && actor.role !== "admin") {
          return { data: null, error: { code: "42501", message: "FORBIDDEN: Access denied." } };
        }
        const queue = simState.queues.find((q) => q.id === ticket.queue_id)!;
        const waiting = simState.tickets.filter(
          (t) => t.queue_id === queue.id && t.status === "waiting"
        );
        const studentsAhead =
          ticket.status === "waiting"
            ? waiting.filter((t) => t.sequence_number < ticket.sequence_number).length
            : 0;

        return {
          data: [
            {
              ticket_id: ticket.id,
              queue_id: ticket.queue_id,
              ticket_code: ticket.ticket_code,
              status: ticket.status,
              sequence_number: ticket.sequence_number,
              students_ahead: studentsAhead,
              total_waiting: waiting.length,
              currently_serving_code: queue.current_ticket_code,
              queue_is_active: queue.is_active,
            },
          ],
          error: null,
        };
      }

      return { data: null, error: { message: "Unknown RPC" } };
    }),

    from: vi.fn((table: string) => {
      if (table === "queues") {
        const buildSelectChain = (filterActive?: boolean, filterId?: string) => ({
          eq: vi.fn((col: string, val: unknown) => {
            if (col === "is_active") return buildSelectChain(Boolean(val), filterId);
            if (col === "id") return buildSelectChain(filterActive, String(val));
            return buildSelectChain(filterActive, filterId);
          }),
          in: vi.fn(async (_col: string, ids: string[]) => ({
            data: simState.queues.filter((q) => ids.includes(q.id)),
            error: null,
          })),
          order: vi.fn(async () => ({
            data: simState.queues.filter((q) =>
              filterActive === undefined ? true : q.is_active === filterActive
            ),
            error: null,
          })),
          maybeSingle: vi.fn(async () => ({
            data: simState.queues.find((q) => q.id === filterId) ?? null,
            error: null,
          })),
        });

        return {
          select: vi.fn(() => buildSelectChain()),
          insert: vi.fn((payload: Partial<SimQueue>) => ({
            select: vi.fn(() => ({
              single: vi.fn(async () => {
                if (simState.queues.some((q) => q.ticket_prefix === payload.ticket_prefix)) {
                  return {
                    data: null,
                    error: { code: "23505", message: "duplicate ticket_prefix" },
                  };
                }
                const row: SimQueue = {
                  id: nextUuid("30000000"),
                  name: payload.name!,
                  office_name: payload.office_name!,
                  description: payload.description ?? null,
                  ticket_prefix: payload.ticket_prefix!,
                  is_active: Boolean(payload.is_active),
                  next_sequence_number: 1,
                  current_ticket_id: null,
                  current_ticket_code: null,
                  created_by: payload.created_by!,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                };
                simState.queues.push(row);
                return { data: row, error: null };
              }),
            })),
          })),
          update: vi.fn((payload: Partial<SimQueue>) => ({
            eq: vi.fn((_col: string, queueId: string) => ({
              select: vi.fn(() => ({
                single: vi.fn(async () => {
                  const target = simState.queues.find((q) => q.id === queueId);
                  if (!target) return { data: null, error: { code: "P0002" } };
                  if (
                    payload.ticket_prefix &&
                    simState.queues.some(
                      (q) => q.id !== queueId && q.ticket_prefix === payload.ticket_prefix
                    )
                  ) {
                    return {
                      data: null,
                      error: { code: "23505", message: "duplicate ticket_prefix" },
                    };
                  }
                  Object.assign(target, payload, { updated_at: new Date().toISOString() });
                  return { data: target, error: null };
                }),
              })),
            })),
          })),
        };
      }

      if (table === "staff_assignments") {
        return {
          select: vi.fn(async () => ({ data: simState.staffAssignments, error: null })),
        };
      }

      if (table === "queue_tickets") {
        return {
          select: vi.fn(() => {
            let idFilter: string | undefined;
            let studentFilter: string | undefined;
            let statusesFilter: TicketStatus[] | undefined;
            const matches = () =>
              simState.tickets.filter(
                (t) =>
                  (idFilter === undefined || t.id === idFilter) &&
                  (studentFilter === undefined || t.student_id === studentFilter) &&
                  (statusesFilter === undefined || statusesFilter.includes(t.status))
              );
            const chain = {
              eq: vi.fn((col: string, val: string) => {
                if (col === "id") idFilter = val;
                if (col === "student_id") studentFilter = val;
                return chain;
              }),
              order: vi.fn(() => ({
                range: vi.fn(async () => ({
                  data: matches(),
                  count: matches().length,
                  error: null,
                })),
              })),
              maybeSingle: vi.fn(async () => ({
                data: matches()[0] ?? null,
                error: null,
              })),
              in: vi.fn((col: string, vals: TicketStatus[]) => {
                if (col === "status") statusesFilter = vals;
                return {
                  order: vi.fn(async () => ({ data: matches(), error: null })),
                  then: (resolve: (val: { data: SimTicket[]; error: null }) => void) =>
                    Promise.resolve({ data: matches(), error: null }).then(resolve),
                };
              }),
            };
            return chain;
          }),
        };
      }

      if (table === "notifications") {
        return {
          select: vi.fn((_cols: string, opts?: { count?: string; head?: boolean }) => {
            let userIdFilter: string | undefined;
            let unreadFilter: boolean | undefined;
            const getFiltered = () =>
              simState.notifications.filter(
                (n) =>
                  (userIdFilter === undefined || n.user_id === userIdFilter) &&
                  (unreadFilter === undefined || n.is_read === unreadFilter)
              );
            const chain = {
              eq: vi.fn((col: string, val: unknown) => {
                if (col === "user_id") userIdFilter = String(val);
                if (col === "is_read") unreadFilter = Boolean(val);
                if (opts?.head && col === "is_read") {
                  return Promise.resolve({
                    data: null,
                    count: getFiltered().length,
                    error: null,
                  });
                }
                return chain;
              }),
              order: vi.fn(() => ({
                range: vi.fn(async () => {
                  const list = getFiltered();
                  return { data: list, count: list.length, error: null };
                }),
              })),
            };
            return chain;
          }),
          update: vi.fn((payload: Partial<SimNotification>) => ({
            eq: vi.fn((_c1: string, noteId: string) => ({
              eq: vi.fn((_c2: string, userId: string) => ({
                select: vi.fn(() => ({
                  maybeSingle: vi.fn(async () => {
                    const note = simState.notifications.find(
                      (n) => n.id === noteId && n.user_id === userId
                    );
                    if (!note) return { data: null, error: null };
                    Object.assign(note, payload);
                    return { data: note, error: null };
                  }),
                })),
              })),
            })),
          })),
        };
      }

      return {};
    }),
  })),
}));

import { GET as adminQueuesGet, POST as adminQueuesPost } from "@/app/api/v1/admin/queues/route";
import { PATCH as adminQueuePatch } from "@/app/api/v1/admin/queues/[queueId]/route";
import { POST as adminQueueActivate } from "@/app/api/v1/admin/queues/[queueId]/activate/route";
import { POST as adminQueueDeactivate } from "@/app/api/v1/admin/queues/[queueId]/deactivate/route";
import { GET as studentQueuesGet } from "@/app/api/v1/queues/route";
import { POST as joinQueuePost } from "@/app/api/v1/queues/[queueId]/tickets/route";
import { GET as activeTicketsGet } from "@/app/api/v1/students/me/tickets/active/route";
import { GET as ticketPosGet } from "@/app/api/v1/tickets/[ticketId]/position/route";
import { GET as notificationsGet } from "@/app/api/v1/notifications/route";
import { PATCH as notificationReadPatch } from "@/app/api/v1/notifications/[notificationId]/read/route";

describe("Phase 3 Queues, Atomic Ticket Join, FIFO, Concurrency & Notifications", () => {
  beforeEach(() => {
    simState.actor = null;
    simState.queues = [];
    simState.tickets = [];
    simState.notifications = [];
    simState.staffAssignments = [];
    simState.joinLocks.clear();
    simState.seqUuid = 1;
    resetRateLimitsForTest();
  });

  function setActor(
    id: string,
    role: Role,
    approvalStatus: ApprovalStatus = "approved",
    fullName = "Test User"
  ) {
    simState.actor = {
      id,
      role,
      approval_status: approvalStatus,
      full_name: fullName,
      college_email: `${id}@college.edu`,
    };
  }

  it("allows admins to create, edit, duplicate-check prefix, activate and deactivate queues", async () => {
    setActor("admin-1", "admin");

    const createRes = await adminQueuesPost(
      new Request("http://localhost:3000/api/v1/admin/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Registrar Counter",
          officeName: "Main Building 102",
          description: "Transcripts and certificates",
          ticketPrefix: "reg",
          isActive: false,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      data: { queue: { id: string; ticketPrefix: string; isActive: boolean } };
    };
    const queueId = createdJson.data.queue.id;
    expect(createdJson.data.queue.ticketPrefix).toBe("REG");
    expect(createdJson.data.queue.isActive).toBe(false);

    // Duplicate prefix check -> 409
    const dupRes = await adminQueuesPost(
      new Request("http://localhost:3000/api/v1/admin/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Duplicate Prefix Queue",
          officeName: "Main Building 103",
          ticketPrefix: "REG",
        }),
      })
    );
    expect(dupRes.status).toBe(409);

    // Edit queue metadata -> 200
    const patchRes = await adminQueuePatch(
      new Request(`http://localhost:3000/api/v1/admin/queues/${queueId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Registrar & Transcripts" }),
      }),
      { params: Promise.resolve({ queueId }) }
    );
    expect(patchRes.status).toBe(200);

    // Activate & deactivate
    const activateRes = await adminQueueActivate(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ queueId }) }
    );
    expect(activateRes.status).toBe(200);

    const listRes = await adminQueuesGet();
    const listJson = (await listRes.json()) as {
      data: { queues: Array<{ name: string; isActive: boolean }> };
    };
    expect(listJson.data.queues[0]?.name).toBe("Registrar & Transcripts");
    expect(listJson.data.queues[0]?.isActive).toBe(true);

    const deactivateRes = await adminQueueDeactivate(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ queueId }) }
    );
    expect(deactivateRes.status).toBe(200);
    expect(simState.queues[0]?.is_active).toBe(false);
  });

  it("enforces FIFO ordering, inactive queue rejection, duplicate prevention, concurrent join safety, and two-ahead notification", async () => {
    setActor("admin-1", "admin");
    const createRes = await adminQueuesPost(
      new Request("http://localhost:3000/api/v1/admin/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Financial Aid",
          officeName: "Room 202",
          ticketPrefix: "FIN",
          isActive: false,
        }),
      })
    );
    const {
      data: {
        queue: { id: queueId },
      },
    } = (await createRes.json()) as { data: { queue: { id: string } } };

    // Student 1 cannot join inactive queue -> 409
    setActor("student-1", "student", "approved");
    const inactiveJoinRes = await joinQueuePost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ queueId }) }
    );
    expect(inactiveJoinRes.status).toBe(409);

    // Admin activates queue
    setActor("admin-1", "admin");
    await adminQueueActivate(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId }),
    });

    // Student 1 sends concurrent duplicate joins -> one 201, one 409
    setActor("student-1", "student", "approved");
    const [concurrentA, concurrentB] = await Promise.all([
      joinQueuePost(new Request("http://localhost:3000", { method: "POST" }), {
        params: Promise.resolve({ queueId }),
      }),
      joinQueuePost(new Request("http://localhost:3000", { method: "POST" }), {
        params: Promise.resolve({ queueId }),
      }),
    ]);
    const statuses = [concurrentA.status, concurrentB.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(simState.tickets.filter((t) => t.student_id === "student-1")).toHaveLength(1);
    expect(simState.tickets[0]?.ticket_code).toBe("FIN-001");

    // Student 2 joins -> FIN-002, studentsAhead = 1
    setActor("student-2", "student", "approved");
    const join2Res = await joinQueuePost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId }),
    });
    const join2Json = (await join2Res.json()) as {
      data: { ticket: { ticketCode: string; studentsAhead: number; totalWaiting: number } };
    };
    expect(join2Res.status).toBe(201);
    expect(join2Json.data.ticket.ticketCode).toBe("FIN-002");
    expect(join2Json.data.ticket.studentsAhead).toBe(1);
    expect(join2Json.data.ticket.totalWaiting).toBe(2);

    // Student 3 joins -> FIN-003, studentsAhead = 2, triggers two_ahead notification!
    setActor("student-3", "student", "approved");
    const join3Res = await joinQueuePost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId }),
    });
    const join3Json = (await join3Res.json()) as {
      data: {
        ticket: {
          ticketId: string;
          ticketCode: string;
          studentsAhead: number;
          totalWaiting: number;
          estimatedWaitTime: null;
        };
      };
    };
    expect(join3Res.status).toBe(201);
    expect(join3Json.data.ticket.ticketCode).toBe("FIN-003");
    expect(join3Json.data.ticket.studentsAhead).toBe(2);
    expect(join3Json.data.ticket.totalWaiting).toBe(3);
    expect(join3Json.data.ticket.estimatedWaitTime).toBeNull();

    // Student 3 sees queue + active ticket + unread two_ahead notification & marks it read
    const [queuesRes, activeRes, posRes, notesRes] = await Promise.all([
      studentQueuesGet(),
      activeTicketsGet(),
      ticketPosGet(new Request("http://localhost:3000"), {
        params: Promise.resolve({ ticketId: join3Json.data.ticket.ticketId }),
      }),
      notificationsGet(new Request("http://localhost:3000/api/v1/notifications?unread=true")),
    ]);

    expect(queuesRes.status).toBe(200);
    expect(activeRes.status).toBe(200);
    expect(posRes.status).toBe(200);
    expect(notesRes.status).toBe(200);

    const notesJson = (await notesRes.json()) as {
      data: { items: Array<{ id: string; type: string; isRead: boolean }>; unreadCount: number };
    };
    expect(notesJson.data.items).toHaveLength(1);
    expect(notesJson.data.items[0]?.type).toBe("two_ahead");
    expect(notesJson.data.unreadCount).toBe(1);

    const readRes = await notificationReadPatch(
      new Request("http://localhost:3000", { method: "PATCH" }),
      { params: Promise.resolve({ notificationId: notesJson.data.items[0]!.id }) }
    );
    expect(readRes.status).toBe(200);
    expect(simState.notifications[0]?.is_read).toBe(true);
  });
});
