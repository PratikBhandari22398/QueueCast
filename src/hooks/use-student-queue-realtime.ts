"use client";

import { useManagedRealtimeSync } from "@/hooks/use-managed-realtime-sync";
import {
  subscribeToStudentQueueUpdates,
  type RealtimeConnectionState,
} from "@/lib/realtime/queue-subscriptions";

export function useStudentQueueRealtime(
  studentId: string,
  enabled: boolean,
  onSyncRequired: () => void
): RealtimeConnectionState {
  return useManagedRealtimeSync({
    enabled,
    subscriptionKey: studentId,
    onSyncRequired,
    subscribe: ({ client, onSyncRequired: handleSync, onStatusChange }) =>
      subscribeToStudentQueueUpdates({
        client,
        studentId,
        onSyncRequired: handleSync,
        onStatusChange,
      }),
  });
}
