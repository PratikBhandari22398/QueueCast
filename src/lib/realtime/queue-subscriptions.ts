import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export type RealtimeConnectionState = "connecting" | "subscribed" | "reconnecting" | "error";

export interface StudentRealtimeSubscriptionOptions {
  client: Pick<SupabaseClient<Database>, "channel" | "getChannels" | "removeChannel">;
  studentId: string;
  onSyncRequired: () => void;
  onStatusChange?: ((status: RealtimeConnectionState) => void) | undefined;
  debounceMs?: number | undefined;
}

export interface StaffRealtimeSubscriptionOptions {
  client: Pick<SupabaseClient<Database>, "channel" | "getChannels" | "removeChannel">;
  staffId: string;
  queueId?: string | undefined;
  onSyncRequired: () => void;
  onStatusChange?: ((status: RealtimeConnectionState) => void) | undefined;
  debounceMs?: number | undefined;
}

export function getStudentChannelName(studentId: string): string {
  return `student-portal-${studentId}`;
}

export function getStaffChannelName(staffId: string, queueId?: string): string {
  return queueId ? `staff-queue-${staffId}-${queueId}` : `staff-portal-${staffId}`;
}

function attachManagedChannel(params: {
  client: Pick<SupabaseClient<Database>, "channel" | "getChannels" | "removeChannel">;
  channelName: string;
  onSyncRequired: () => void;
  onStatusChange?: ((status: RealtimeConnectionState) => void) | undefined;
  debounceMs: number;
  registerListeners: (
    channel: RealtimeChannel,
    scheduleSync: (immediate?: boolean) => void
  ) => RealtimeChannel;
}): () => void {
  const { client, channelName, onSyncRequired, onStatusChange, debounceMs, registerListeners } =
    params;
  const expectedTopic = `realtime:${channelName}`;

  for (const existing of client.getChannels()) {
    if (existing.topic === expectedTopic || existing.topic === channelName) {
      void client.removeChannel(existing);
    }
  }

  let disposed = false;
  let hasSubscribedOnce = false;
  let wasDisconnected = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleSync = (immediate = false) => {
    if (disposed) return;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (immediate) {
      onSyncRequired();
      return;
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      if (!disposed) {
        onSyncRequired();
      }
    }, debounceMs);
  };

  onStatusChange?.("connecting");

  const baseChannel = client.channel(channelName);
  const configuredChannel = registerListeners(baseChannel, scheduleSync);

  configuredChannel.subscribe((status) => {
    if (disposed) return;

    if (status === "SUBSCRIBED") {
      onStatusChange?.("subscribed");
      if (hasSubscribedOnce && wasDisconnected) {
        wasDisconnected = false;
        scheduleSync(true);
      }
      hasSubscribedOnce = true;
      return;
    }

    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      wasDisconnected = true;
      onStatusChange?.("error");
      return;
    }

    if (status === "CLOSED") {
      wasDisconnected = true;
      onStatusChange?.("reconnecting");
    }
  });

  return () => {
    disposed = true;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    void client.removeChannel(configuredChannel);
  };
}

/**
 * Attaches a single RLS-scoped Supabase Realtime subscription for a student's
 * active queues, owned tickets, and owned notifications.
 */
export function subscribeToStudentQueueUpdates(
  options: StudentRealtimeSubscriptionOptions
): () => void {
  const { client, studentId, onSyncRequired, onStatusChange, debounceMs = 150 } = options;
  return attachManagedChannel({
    client,
    channelName: getStudentChannelName(studentId),
    onSyncRequired,
    onStatusChange,
    debounceMs,
    registerListeners: (channel, scheduleSync) =>
      channel
        .on("postgres_changes", { event: "*", schema: "public", table: "queues" }, () =>
          scheduleSync(false)
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "queue_tickets",
            filter: `student_id=eq.${studentId}`,
          },
          () => scheduleSync(false)
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${studentId}`,
          },
          () => scheduleSync(false)
        ),
  });
}

/**
 * Attaches an RLS-scoped Supabase Realtime subscription for Office Staff to watch
 * assigned queue metadata and FIFO waiting/called ticket updates.
 */
export function subscribeToStaffQueueUpdates(
  options: StaffRealtimeSubscriptionOptions
): () => void {
  const { client, staffId, queueId, onSyncRequired, onStatusChange, debounceMs = 150 } = options;
  return attachManagedChannel({
    client,
    channelName: getStaffChannelName(staffId, queueId),
    onSyncRequired,
    onStatusChange,
    debounceMs,
    registerListeners: (channel, scheduleSync) =>
      channel
        .on(
          "postgres_changes",
          queueId
            ? { event: "*", schema: "public", table: "queues", filter: `id=eq.${queueId}` }
            : { event: "*", schema: "public", table: "queues" },
          () => scheduleSync(false)
        )
        .on(
          "postgres_changes",
          queueId
            ? {
                event: "*",
                schema: "public",
                table: "queue_tickets",
                filter: `queue_id=eq.${queueId}`,
              }
            : { event: "*", schema: "public", table: "queue_tickets" },
          () => scheduleSync(false)
        ),
  });
}
