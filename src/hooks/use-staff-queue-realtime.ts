"use client";

import { useManagedRealtimeSync } from "@/hooks/use-managed-realtime-sync";
import {
  subscribeToStaffQueueUpdates,
  type RealtimeConnectionState,
} from "@/lib/realtime/queue-subscriptions";

export function useStaffQueueRealtime(
  staffId: string,
  queueId: string | undefined,
  enabled: boolean,
  onSyncRequired: () => void
): RealtimeConnectionState {
  return useManagedRealtimeSync({
    enabled,
    subscriptionKey: staffId ? `${staffId}:${queueId ?? "__all__"}` : "",
    onSyncRequired,
    subscribe: ({ client, onSyncRequired: handleSync, onStatusChange }) =>
      subscribeToStaffQueueUpdates({
        client,
        staffId,
        queueId,
        onSyncRequired: handleSync,
        onStatusChange,
      }),
  });
}
