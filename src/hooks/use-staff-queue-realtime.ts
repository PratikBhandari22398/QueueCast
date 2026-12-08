"use client";

import * as React from "react";
import { createSupabaseBrowserClient } from "@/lib/db/supabase-browser";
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
  const [connectionState, setConnectionState] =
    React.useState<RealtimeConnectionState>("connecting");

  const syncCallbackRef = React.useRef(onSyncRequired);
  React.useEffect(() => {
    syncCallbackRef.current = onSyncRequired;
  }, [onSyncRequired]);

  React.useEffect(() => {
    if (!enabled || !staffId) {
      return;
    }

    let cleanup: (() => void) | undefined;
    try {
      const client = createSupabaseBrowserClient();
      cleanup = subscribeToStaffQueueUpdates({
        client,
        staffId,
        queueId,
        onSyncRequired: () => syncCallbackRef.current(),
        onStatusChange: setConnectionState,
      });
    } catch {
      setConnectionState("error");
    }

    return () => {
      cleanup?.();
    };
  }, [enabled, queueId, staffId]);

  return connectionState;
}
