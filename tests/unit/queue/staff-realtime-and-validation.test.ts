import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getStaffChannelName,
  subscribeToStaffQueueUpdates,
} from "@/lib/realtime/queue-subscriptions";
import { assignStaffSchema } from "@/lib/validation/queue";

describe("Phase 4 Staff Assignment Validation", () => {
  it("accepts a valid staffId UUID and rejects extra fields", () => {
    const valid = assignStaffSchema.parse({
      staffId: "11111111-1111-4111-8111-111111111111",
    });
    expect(valid.staffId).toBe("11111111-1111-4111-8111-111111111111");

    expect(() => assignStaffSchema.parse({ staffId: "bad-id" })).toThrow();
    expect(() =>
      assignStaffSchema.parse({
        staffId: "11111111-1111-4111-8111-111111111111",
        assigned_by: "spoofed",
      })
    ).toThrow();
  });
});

describe("Phase 4 Staff Realtime Subscription", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("subscribes to queue-filtered channels, debounces events, and unsubscribes cleanly", () => {
    vi.useFakeTimers();

    const listeners: Array<{ table: string; filter?: string | undefined; cb: () => void }> = [];
    const channelObj = {
      topic: `realtime:${getStaffChannelName("staff-1", "queue-9")}`,
      on: vi.fn(
        (_t: string, cfg: { table: string; filter?: string | undefined }, cb: () => void) => {
          listeners.push({ table: cfg.table, filter: cfg.filter, cb });
          return channelObj;
        }
      ),
      subscribe: vi.fn((cb: (status: string) => void) => {
        cb("SUBSCRIBED");
        return channelObj;
      }),
    };

    const client = {
      channel: vi.fn(() => channelObj as never),
      getChannels: vi.fn(() => []),
      removeChannel: vi.fn(async () => "ok" as const),
    };

    const onSync = vi.fn();
    const cleanup = subscribeToStaffQueueUpdates({
      client,
      staffId: "staff-1",
      queueId: "queue-9",
      onSyncRequired: onSync,
      debounceMs: 150,
    });

    expect(listeners.map((l) => [l.table, l.filter])).toEqual([
      ["queues", "id=eq.queue-9"],
      ["queue_tickets", "queue_id=eq.queue-9"],
    ]);

    listeners[0]?.cb();
    listeners[1]?.cb();
    vi.advanceTimersByTime(150);
    expect(onSync).toHaveBeenCalledTimes(1);

    cleanup();
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
  });
});
