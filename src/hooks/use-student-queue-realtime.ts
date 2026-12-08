"use client";

import * as React from "react";
import { createSupabaseBrowserClient } from "@/lib/db/supabase-browser";
import {
  subscribeToStudentQueueUpdates,
  type RealtimeConnectionState,
} from "@/lib/realtime/queue-subscriptions";

export function useStudentQueueRealtime(
  studentId: string,
  enabled: boolean,
  onSyncRequired: () => void
): RealtimeConnectionState {
  const [connectionState, setConnectionState] =
    React.useState<RealtimeConnectionState>("connecting");

  const syncCallbackRef = React.useRef(onSyncRequired);
  React.useEffect(() => {
    syncCallbackRef.current = onSyncRequired;
  }, [onSyncRequired]);

  React.useEffect(() => {
    if (!enabled || !studentId) {
      return;
    }

    let cleanup: (() => void) | undefined;
    try {
      const client = createSupabaseBrowserClient();
      cleanup = subscribeToStudentQueueUpdates({
        client,
        studentId,
        onSyncRequired: () => syncCallbackRef.current(),
        onStatusChange: setConnectionState,
      });
    } catch {
      setConnectionState("error");
    }

    return () => {
      cleanup?.();
    };
  }, [enabled, studentId]);

  return connectionState;
}
