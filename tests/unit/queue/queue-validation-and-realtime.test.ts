import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getStudentChannelName,
  subscribeToStudentQueueUpdates,
} from "@/lib/realtime/queue-subscriptions";
import { createQueueSchema, updateQueueSchema } from "@/lib/validation/queue";

describe("Phase 3 Queue Validation Schemas", () => {
  it("normalizes ticketPrefix to uppercase and trims queue fields", () => {
    const parsed = createQueueSchema.parse({
      name: "  Admissions Desk  ",
      officeName: "  Admin Block 101 ",
      description: "  New student document verification ",
      ticketPrefix: " adm01 ",
      isActive: true,
    });

    expect(parsed).toEqual({
      name: "Admissions Desk",
      officeName: "Admin Block 101",
      description: "New student document verification",
      ticketPrefix: "ADM01",
      isActive: true,
    });
  });

  it("rejects invalid prefixes and unexpected mass-assignment fields", () => {
    expect(() =>
      createQueueSchema.parse({
        name: "Finance",
        officeName: "Block B",
        ticketPrefix: "a!",
      })
    ).toThrow();

    expect(() =>
      createQueueSchema.parse({
        name: "Finance",
        officeName: "Block B",
        ticketPrefix: "FIN",
        next_sequence_number: 999,
      })
    ).toThrow();

    expect(() => updateQueueSchema.parse({})).toThrow();
  });
});

describe("Phase 3 Supabase Realtime Subscription Management", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function createMockRealtimeClient() {
    const handlers: Array<{
      table: string;
      filter?: string | undefined;
      callback: () => void;
    }> = [];
    let statusListener: ((status: string) => void) | null = null;
    const channelObj = {
      topic: `realtime:${getStudentChannelName("stu-1")}`,
      on: vi.fn(
        (
          _type: string,
          config: { table: string; filter?: string | undefined },
          callback: () => void
        ) => {
          handlers.push({
            table: config.table,
            filter: config.filter,
            callback,
          });
          return channelObj;
        }
      ),
      subscribe: vi.fn((cb: (status: string) => void) => {
        statusListener = cb;
        cb("SUBSCRIBED");
        return channelObj;
      }),
    };

    const existingStaleChannel = { topic: `realtime:${getStudentChannelName("stu-1")}` };

    const client = {
      channel: vi.fn(() => channelObj as never),
      getChannels: vi.fn(() => [existingStaleChannel as never]),
      removeChannel: vi.fn(async () => "ok" as const),
    };

    return {
      client,
      handlers,
      emitStatus: (status: string) => statusListener?.(status),
    };
  }

  it("subscribes to queues, scoped queue_tickets, and scoped notifications and cleans up stale channels", () => {
    const { client, handlers } = createMockRealtimeClient();
    const statuses: string[] = [];

    const cleanup = subscribeToStudentQueueUpdates({
      client,
      studentId: "stu-1",
      onSyncRequired: vi.fn(),
      onStatusChange: (s) => statuses.push(s),
    });

    // Removes any pre-existing duplicate channel before re-subscribing
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
    expect(handlers.map((h) => h.table)).toEqual(["queues", "queue_tickets", "notifications"]);
    expect(handlers[1]?.filter).toBe("student_id=eq.stu-1");
    expect(handlers[2]?.filter).toBe("user_id=eq.stu-1");
    expect(statuses).toEqual(["connecting", "subscribed"]);

    cleanup();
    expect(client.removeChannel).toHaveBeenCalledTimes(2);
  });

  it("debounces bursts of realtime events and reconciles immediately after reconnect", () => {
    vi.useFakeTimers();
    const { client, handlers, emitStatus } = createMockRealtimeClient();
    const onSyncRequired = vi.fn();
    const statuses: string[] = [];

    const cleanup = subscribeToStudentQueueUpdates({
      client,
      studentId: "stu-1",
      onSyncRequired,
      onStatusChange: (s) => statuses.push(s),
      debounceMs: 150,
    });

    // Simulate burst across all 3 tables
    handlers[0]?.callback();
    handlers[1]?.callback();
    handlers[2]?.callback();
    expect(onSyncRequired).not.toHaveBeenCalled();

    vi.advanceTimersByTime(150);
    expect(onSyncRequired).toHaveBeenCalledTimes(1);

    // Simulate disconnect + reconnect -> triggers immediate snapshot sync
    emitStatus("CLOSED");
    emitStatus("SUBSCRIBED");
    expect(statuses).toContain("reconnecting");
    expect(onSyncRequired).toHaveBeenCalledTimes(2);

    // Unmount cancels any pending debounced sync
    handlers[0]?.callback();
    cleanup();
    vi.advanceTimersByTime(500);
    expect(onSyncRequired).toHaveBeenCalledTimes(2);
  });
});
