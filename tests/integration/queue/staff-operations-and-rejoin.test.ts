import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitsForTest } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

type Role = "student" | "staff" | "admin";
type TicketStatus = "waiting" | "called" | "completed" | "skipped";

interface SimProfile {
  id: string;
  full_name: string;
  college_email: string;
  role: Role;
  approval_status: "pending" | "approved" | "rejected";
}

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

interface SimAssignment {
  id: string;
  queue_id: string;
  staff_id: string;
  assigned_by: string;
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

const sim = vi.hoisted(() => ({
  actorId: null as string | null,
  profiles: [] as SimProfile[],
  queues: [] as SimQueue[],
  assignments: [] as SimAssignment[],
  tickets: [] as SimTicket[],
  notifications: [] as SimNotification[],
  seqId: 1,
}));

function makeUuid(prefix: string): string {
  const n = sim.seqId++;
  return `${prefix.padEnd(8, "0").slice(0, 8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function maybeNotifyTwoAhead(queue: SimQueue) {
  const waitingOrdered = sim.tickets
    .filter((t) => t.queue_id === queue.id && t.status === "waiting")
    .sort((a, b) => a.sequence_number - b.sequence_number);
  const third = waitingOrdered[2];
  if (!third) return;
  if (sim.notifications.some((n) => n.ticket_id === third.id && n.type === "two_ahead")) return;
  sim.notifications.push({
    id: makeUuid("90000000"),
    user_id: third.student_id,
    ticket_id: third.id,
    queue_id: queue.id,
    type: "two_ahead",
    message: `Two students remain ahead of your ticket ${third.ticket_code} for ${queue.name}.`,
    is_read: false,
    created_at: new Date().toISOString(),
  });
}

vi.mock("@/services/audit.service", () => ({
  recordAuditEvent: vi.fn(async () => undefined),
}));

vi.mock("@/lib/env/server", () => ({
  hasSupabaseAdminSecret: vi.fn(() => false),
  getServerEnv: vi.fn(() => ({ APP_ENV: "test" })),
}));

vi.mock("@/lib/auth/session", () => ({
  getServerSessionContext: vi.fn(async () => {
    const p = sim.profiles.find((x) => x.id === sim.actorId);
    if (!p) return null;
    return {
      authUser: { id: p.id },
      profile: {
        ...p,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    };
  }),
  getAuthenticatedSupabaseUser: vi.fn(async () => (sim.actorId ? { id: sim.actorId } : null)),
}));

vi.mock("@/lib/db/supabase-server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: vi.fn(async (fn: string, args: Record<string, string>) => {
      const actor = sim.profiles.find((p) => p.id === sim.actorId);
      if (!actor) return { data: null, error: { code: "28000", message: "UNAUTHORIZED" } };

      if (fn === "join_queue_atomic") {
        if (actor.role !== "student" || actor.approval_status !== "approved") {
          return { data: null, error: { code: "42501", message: "FORBIDDEN" } };
        }
        const q = sim.queues.find((x) => x.id === args.p_queue_id);
        if (!q) return { data: null, error: { code: "P0002", message: "NOT_FOUND" } };
        if (!q.is_active) {
          return {
            data: null,
            error: { code: "23514", message: "CONFLICT: Queue is currently inactive." },
          };
        }
        if (
          sim.tickets.some(
            (t) =>
              t.queue_id === q.id &&
              t.student_id === actor.id &&
              (t.status === "waiting" || t.status === "called")
          )
        ) {
          return {
            data: null,
            error: { code: "23505", message: "CONFLICT: Duplicate active ticket in this queue." },
          };
        }
        const seq = q.next_sequence_number++;
        const ticket: SimTicket = {
          id: makeUuid("30000000"),
          queue_id: q.id,
          student_id: actor.id,
          ticket_code: `${q.ticket_prefix}-${String(seq).padStart(3, "0")}`,
          sequence_number: seq,
          status: "waiting",
          created_at: new Date().toISOString(),
          called_at: null,
          completed_at: null,
          skipped_at: null,
          processed_by: null,
        };
        sim.tickets.push(ticket);
        maybeNotifyTwoAhead(q);
        return { data: ticket, error: null };
      }

      if (fn === "call_next_ticket_atomic") {
        const q = sim.queues.find((x) => x.id === args.p_queue_id);
        if (!q) return { data: null, error: { code: "P0002", message: "NOT_FOUND" } };
        const isAssigned = sim.assignments.some(
          (a) => a.queue_id === q.id && a.staff_id === actor.id
        );
        if (actor.role !== "admin" && !isAssigned) {
          return { data: null, error: { code: "42501", message: "FORBIDDEN" } };
        }
        if (
          q.current_ticket_id ||
          sim.tickets.some((t) => t.queue_id === q.id && t.status === "called")
        ) {
          return {
            data: null,
            error: {
              code: "23505",
              message:
                "CONFLICT: Complete or skip the currently called ticket before calling the next student.",
            },
          };
        }
        const nextWaiting = sim.tickets
          .filter((t) => t.queue_id === q.id && t.status === "waiting")
          .sort((a, b) => a.sequence_number - b.sequence_number)[0];
        if (!nextWaiting) {
          return {
            data: null,
            error: { code: "P0002", message: "CONFLICT: No waiting tickets remain in this queue." },
          };
        }
        nextWaiting.status = "called";
        nextWaiting.called_at = new Date().toISOString();
        nextWaiting.processed_by = actor.id;
        q.current_ticket_id = nextWaiting.id;
        q.current_ticket_code = nextWaiting.ticket_code;
        sim.notifications.push({
          id: makeUuid("90000000"),
          user_id: nextWaiting.student_id,
          ticket_id: nextWaiting.id,
          queue_id: q.id,
          type: "called",
          message: `Your ticket ${nextWaiting.ticket_code} is now being called.`,
          is_read: false,
          created_at: new Date().toISOString(),
        });
        maybeNotifyTwoAhead(q);
        return { data: { queue: q, ticket: nextWaiting }, error: null };
      }

      if (fn === "complete_ticket_atomic" || fn === "skip_ticket_atomic") {
        const ticket = sim.tickets.find((t) => t.id === args.p_ticket_id);
        if (!ticket) return { data: null, error: { code: "P0002", message: "NOT_FOUND" } };
        const q = sim.queues.find((x) => x.id === ticket.queue_id)!;
        const isAssigned = sim.assignments.some(
          (a) => a.queue_id === q.id && a.staff_id === actor.id
        );
        if (actor.role !== "admin" && !isAssigned) {
          return { data: null, error: { code: "42501", message: "FORBIDDEN" } };
        }
        if (ticket.status !== "called") {
          return {
            data: null,
            error: {
              code: "23514",
              message: "CONFLICT: Only a currently called ticket can be updated.",
            },
          };
        }
        const isComplete = fn === "complete_ticket_atomic";
        ticket.status = isComplete ? "completed" : "skipped";
        if (isComplete) {
          ticket.completed_at = new Date().toISOString();
        } else {
          ticket.skipped_at = new Date().toISOString();
        }
        ticket.processed_by = actor.id;
        if (q.current_ticket_id === ticket.id) {
          q.current_ticket_id = null;
          q.current_ticket_code = null;
        }
        sim.notifications.push({
          id: makeUuid("90000000"),
          user_id: ticket.student_id,
          ticket_id: ticket.id,
          queue_id: q.id,
          type: isComplete ? "completed" : "skipped",
          message: isComplete
            ? `Your request for ticket ${ticket.ticket_code} has been marked completed.`
            : `Your ticket ${ticket.ticket_code} was marked Skipped / No-Show.`,
          is_read: false,
          created_at: new Date().toISOString(),
        });
        maybeNotifyTwoAhead(q);
        return { data: ticket, error: null };
      }

      if (fn === "get_ticket_position_metrics") {
        const ticket = sim.tickets.find((t) => t.id === args.p_ticket_id);
        if (!ticket) return { data: null, error: { code: "P0002", message: "NOT_FOUND" } };
        const q = sim.queues.find((x) => x.id === ticket.queue_id)!;
        const waiting = sim.tickets.filter((t) => t.queue_id === q.id && t.status === "waiting");
        const ahead =
          ticket.status === "waiting"
            ? waiting.filter((t) => t.sequence_number < ticket.sequence_number).length
            : 0;
        return {
          data: [
            {
              ticket_id: ticket.id,
              queue_id: q.id,
              ticket_code: ticket.ticket_code,
              status: ticket.status,
              sequence_number: ticket.sequence_number,
              students_ahead: ahead,
              total_waiting: waiting.length,
              currently_serving_code: q.current_ticket_code,
              queue_is_active: q.is_active,
            },
          ],
          error: null,
        };
      }

      return { data: null, error: { message: "Unhandled RPC" } };
    }),

    from: vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => {
            let eqId: string | undefined;
            let eqRole: Role | undefined;
            let inIds: string[] | undefined;
            const filterRows = () =>
              sim.profiles.filter(
                (p) =>
                  (eqId === undefined || p.id === eqId) &&
                  (eqRole === undefined || p.role === eqRole) &&
                  (inIds === undefined || inIds.includes(p.id))
              );
            const chain = {
              eq: vi.fn((col: string, val: string) => {
                if (col === "id") eqId = val;
                if (col === "role") eqRole = val as Role;
                return chain;
              }),
              in: vi.fn(async (_col: string, vals: string[]) => {
                inIds = vals;
                return { data: filterRows(), error: null };
              }),
              order: vi.fn(async () => ({ data: filterRows(), error: null })),
              maybeSingle: vi.fn(async () => ({ data: filterRows()[0] ?? null, error: null })),
            };
            return chain;
          }),
        };
      }

      if (table === "queues") {
        return {
          select: vi.fn(() => {
            let eqId: string | undefined;
            let inIds: string[] | undefined;
            const getRows = () =>
              sim.queues.filter(
                (q) =>
                  (eqId === undefined || q.id === eqId) &&
                  (inIds === undefined || inIds.includes(q.id))
              );
            const chain = {
              eq: vi.fn((col: string, val: unknown) => {
                if (col === "id") eqId = String(val);
                return chain;
              }),
              in: vi.fn((_col: string, vals: string[]) => {
                inIds = vals;
                return chain;
              }),
              order: vi.fn(async () => ({ data: getRows(), error: null })),
              maybeSingle: vi.fn(async () => ({ data: getRows()[0] ?? null, error: null })),
            };
            return chain;
          }),
        };
      }

      if (table === "staff_assignments") {
        return {
          select: vi.fn(() => {
            let staffId: string | undefined;
            let queueId: string | undefined;
            const matches = () =>
              sim.assignments.filter(
                (a) =>
                  (staffId === undefined || a.staff_id === staffId) &&
                  (queueId === undefined || a.queue_id === queueId)
              );
            const chain = {
              eq: vi.fn((col: string, val: string) => {
                if (col === "staff_id") staffId = val;
                if (col === "queue_id") queueId = val;
                return chain;
              }),
              maybeSingle: vi.fn(async () => ({ data: matches()[0] ?? null, error: null })),
              then: (resolve: (v: { data: SimAssignment[]; error: null }) => void) =>
                Promise.resolve({ data: matches(), error: null }).then(resolve),
            };
            return chain;
          }),
          insert: vi.fn((payload: { queue_id: string; staff_id: string; assigned_by: string }) => ({
            select: vi.fn(() => ({
              single: vi.fn(async () => {
                if (
                  sim.assignments.some(
                    (a) => a.queue_id === payload.queue_id && a.staff_id === payload.staff_id
                  )
                ) {
                  return { data: null, error: { code: "23505", message: "duplicate assignment" } };
                }
                const created: SimAssignment = {
                  id: makeUuid("50000000"),
                  ...payload,
                };
                sim.assignments.push(created);
                return { data: created, error: null };
              }),
            })),
          })),
          delete: vi.fn(() => ({
            eq: vi.fn(async (_col: string, assignmentId: string) => {
              sim.assignments = sim.assignments.filter((a) => a.id !== assignmentId);
              return { error: null };
            }),
          })),
        };
      }

      if (table === "queue_tickets") {
        return {
          select: vi.fn(() => {
            let eqId: string | undefined;
            let eqQueueId: string | undefined;
            let eqStudentId: string | undefined;
            let inQueues: string[] | undefined;
            let inStatuses: TicketStatus[] | undefined;
            const matches = () =>
              sim.tickets.filter(
                (t) =>
                  (eqId === undefined || t.id === eqId) &&
                  (eqQueueId === undefined || t.queue_id === eqQueueId) &&
                  (eqStudentId === undefined || t.student_id === eqStudentId) &&
                  (inQueues === undefined || inQueues.includes(t.queue_id)) &&
                  (inStatuses === undefined || inStatuses.includes(t.status))
              );
            const chain = {
              eq: vi.fn((col: string, val: string) => {
                if (col === "id") eqId = val;
                if (col === "queue_id") eqQueueId = val;
                if (col === "student_id") eqStudentId = val;
                return chain;
              }),
              in: vi.fn((col: string, vals: string[]) => {
                if (col === "queue_id") inQueues = vals;
                if (col === "status") inStatuses = vals as TicketStatus[];
                return chain;
              }),
              order: vi.fn(async () => ({ data: matches(), error: null })),
              maybeSingle: vi.fn(async () => ({ data: matches()[0] ?? null, error: null })),
              then: (resolve: (v: { data: SimTicket[]; error: null }) => void) =>
                Promise.resolve({ data: matches(), error: null }).then(resolve),
            };
            return chain;
          }),
        };
      }

      return {};
    }),
  })),
}));

import { GET as adminStaffGet } from "@/app/api/v1/admin/staff/route";
import { POST as assignStaffPost } from "@/app/api/v1/admin/queues/[queueId]/staff/route";
import { DELETE as unassignStaffDelete } from "@/app/api/v1/admin/queues/[queueId]/staff/[staffId]/route";
import { POST as joinQueuePost } from "@/app/api/v1/queues/[queueId]/tickets/route";
import { GET as staffQueuesGet } from "@/app/api/v1/staff/queues/route";
import { GET as staffQueueDetailGet } from "@/app/api/v1/staff/queues/[queueId]/route";
import { POST as callNextPost } from "@/app/api/v1/staff/queues/[queueId]/call-next/route";
import { POST as completeTicketPost } from "@/app/api/v1/staff/tickets/[ticketId]/complete/route";
import { POST as skipTicketPost } from "@/app/api/v1/staff/tickets/[ticketId]/skip/route";
import { POST as rejoinTicketPost } from "@/app/api/v1/students/me/tickets/[ticketId]/rejoin/route";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STAFF_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const STUDENT_1_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_2_ID = "22222222-2222-4222-8222-222222222222";
const QUEUE_ID = "99999999-9999-4999-8999-999999999999";

describe("Phase 4 Staff Workflows, Skip/Rejoin & Admin Staff Assignment", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
    sim.seqId = 1;
    sim.assignments = [];
    sim.tickets = [];
    sim.notifications = [];
    sim.profiles = [
      {
        id: ADMIN_ID,
        full_name: "Campus Admin",
        college_email: "admin@college.edu",
        role: "admin",
        approval_status: "approved",
      },
      {
        id: STAFF_ID,
        full_name: "Desk Officer",
        college_email: "staff@college.edu",
        role: "staff",
        approval_status: "approved",
      },
      {
        id: STUDENT_1_ID,
        full_name: "Student One",
        college_email: "stu1@college.edu",
        role: "student",
        approval_status: "approved",
      },
      {
        id: STUDENT_2_ID,
        full_name: "Student Two",
        college_email: "stu2@college.edu",
        role: "student",
        approval_status: "approved",
      },
    ];
    sim.queues = [
      {
        id: QUEUE_ID,
        name: "Examinations Cell",
        office_name: "Academic Block 201",
        description: "Grade cards and exam queries",
        ticket_prefix: "EXM",
        is_active: true,
        next_sequence_number: 1,
        current_ticket_id: null,
        current_ticket_code: null,
        created_by: ADMIN_ID,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
  });

  it("allows admins to assign staff, blocks duplicate & non-staff assignments, and supports unassign", async () => {
    sim.actorId = ADMIN_ID;

    const staffListRes = await adminStaffGet();
    expect(staffListRes.status).toBe(200);
    const staffListJson = (await staffListRes.json()) as { data: { staff: Array<{ id: string }> } };
    expect(staffListJson.data.staff).toHaveLength(1);

    // Reject assigning a student user -> 422
    const nonStaffRes = await assignStaffPost(
      new Request("http://localhost:3000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: STUDENT_1_ID }),
      }),
      { params: Promise.resolve({ queueId: QUEUE_ID }) }
    );
    expect(nonStaffRes.status).toBe(422);

    // Assign valid staff -> 201
    const assignRes = await assignStaffPost(
      new Request("http://localhost:3000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: STAFF_ID }),
      }),
      { params: Promise.resolve({ queueId: QUEUE_ID }) }
    );
    expect(assignRes.status).toBe(201);

    // Prevent duplicate assignment -> 409
    const dupRes = await assignStaffPost(
      new Request("http://localhost:3000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: STAFF_ID }),
      }),
      { params: Promise.resolve({ queueId: QUEUE_ID }) }
    );
    expect(dupRes.status).toBe(409);

    // Unassign -> 200
    const delRes = await unassignStaffDelete(
      new Request("http://localhost:3000", { method: "DELETE" }),
      { params: Promise.resolve({ queueId: QUEUE_ID, staffId: STAFF_ID }) }
    );
    expect(delRes.status).toBe(200);
    expect(sim.assignments).toHaveLength(0);
  });

  it("runs complete staff call-next, complete, skip/no-show, and student rejoin-at-end lifecycle", async () => {
    sim.actorId = ADMIN_ID;
    await assignStaffPost(
      new Request("http://localhost:3000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: STAFF_ID }),
      }),
      { params: Promise.resolve({ queueId: QUEUE_ID }) }
    );

    // Empty queue call-next -> 409 CONFLICT
    sim.actorId = STAFF_ID;
    const emptyCallRes = await callNextPost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ queueId: QUEUE_ID }) }
    );
    expect(emptyCallRes.status).toBe(409);

    // Two students join in FIFO order
    sim.actorId = STUDENT_1_ID;
    const j1 = await joinQueuePost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId: QUEUE_ID }),
    });
    expect(j1.status).toBe(201);
    const t1Id = ((await j1.json()) as { data: { ticket: { ticketId: string } } }).data.ticket
      .ticketId;

    sim.actorId = STUDENT_2_ID;
    const j2 = await joinQueuePost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId: QUEUE_ID }),
    });
    expect(j2.status).toBe(201);
    const t2Id = ((await j2.json()) as { data: { ticket: { ticketId: string } } }).data.ticket
      .ticketId;

    // Staff views assigned queue detail (safe projection: studentName present, no email)
    sim.actorId = STAFF_ID;
    const queuesRes = await staffQueuesGet();
    expect(queuesRes.status).toBe(200);
    const detailRes = await staffQueueDetailGet(new Request("http://localhost:3000"), {
      params: Promise.resolve({ queueId: QUEUE_ID }),
    });
    expect(detailRes.status).toBe(200);
    const detailJson = (await detailRes.json()) as {
      data: { waitingTickets: Array<{ ticketCode: string; studentName: string }> };
    };
    expect(detailJson.data.waitingTickets.map((t) => t.ticketCode)).toEqual(["EXM-001", "EXM-002"]);
    expect(detailJson.data.waitingTickets[0]?.studentName).toBe("Student One");

    // Staff calls next -> EXM-001 becomes called
    const call1 = await callNextPost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId: QUEUE_ID }),
    });
    expect(call1.status).toBe(200);
    expect(sim.queues[0]?.current_ticket_code).toBe("EXM-001");

    // Cannot call another while EXM-001 is still called -> 409
    const doubleCall = await callNextPost(
      new Request("http://localhost:3000", { method: "POST" }),
      {
        params: Promise.resolve({ queueId: QUEUE_ID }),
      }
    );
    expect(doubleCall.status).toBe(409);

    // Staff skips EXM-001 (No-Show) -> skipped, queue current clears, skipped notification created
    const skipRes = await skipTicketPost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ ticketId: t1Id }),
    });
    expect(skipRes.status).toBe(200);
    expect(sim.queues[0]?.current_ticket_code).toBeNull();
    expect(sim.notifications.some((n) => n.ticket_id === t1Id && n.type === "skipped")).toBe(true);

    // Cannot complete or skip an already-skipped ticket -> 409
    const completeAfterSkip = await completeTicketPost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ ticketId: t1Id }) }
    );
    expect(completeAfterSkip.status).toBe(409);

    // Staff calls next -> EXM-002 becomes called
    const call2 = await callNextPost(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ queueId: QUEUE_ID }),
    });
    expect(call2.status).toBe(200);
    expect(sim.queues[0]?.current_ticket_code).toBe("EXM-002");

    // Student 1 rejoins using skipped ticket -> gets NEW EXM-003 at the end!
    sim.actorId = STUDENT_1_ID;
    const rejoinRes = await rejoinTicketPost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ ticketId: t1Id }) }
    );
    expect(rejoinRes.status).toBe(201);
    const rejoinJson = (await rejoinRes.json()) as {
      data: { ticket: { ticketCode: string; sequenceNumber: number } };
    };
    expect(rejoinJson.data.ticket.ticketCode).toBe("EXM-003");
    expect(rejoinJson.data.ticket.sequenceNumber).toBe(3);

    // Duplicate rejoin attempt while active EXM-003 exists -> 409
    const dupRejoinRes = await rejoinTicketPost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ ticketId: t1Id }) }
    );
    expect(dupRejoinRes.status).toBe(409);

    // Staff completes EXM-002 -> completed + notification
    sim.actorId = STAFF_ID;
    const complete2 = await completeTicketPost(
      new Request("http://localhost:3000", { method: "POST" }),
      { params: Promise.resolve({ ticketId: t2Id }) }
    );
    expect(complete2.status).toBe(200);
    expect(sim.notifications.some((n) => n.ticket_id === t2Id && n.type === "completed")).toBe(
      true
    );
    expect(sim.queues[0]?.current_ticket_code).toBeNull();
  });
});
