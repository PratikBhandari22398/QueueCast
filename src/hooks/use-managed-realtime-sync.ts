"use client";

import * as React from "react";
import { createSupabaseBrowserClient } from "@/lib/db/supabase-browser";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

interface UseManagedRealtimeSyncOptions {
  enabled: boolean;
  subscriptionKey: string;
  onSyncRequired: () => void;
  subscribe: (params: {
    client: SupabaseClient<Database>;
    onSyncRequired: () => void;
    onStatusChange: (status: RealtimeConnectionState) => void;
  }) => () => void;
}

/**
 * Ensures the browser Supabase client has hydrated its cookie-backed session
 * and applied the authenticated JWT to Realtime before opening channel
 * subscriptions, preventing anonymous phx_join races against PostgreSQL RLS.
 */
export function useManagedRealtimeSync({
  enabled,
  subscriptionKey,
  onSyncRequired,
  subscribe,
}: UseManagedRealtimeSyncOptions): RealtimeConnectionState {
  const [connectionState, setConnectionState] =
    React.useState<RealtimeConnectionState>("connecting");

  const syncCallbackRef = React.useRef(onSyncRequired);
  const subscribeRef = React.useRef(subscribe);

  React.useEffect(() => {
    syncCallbackRef.current = onSyncRequired;
  }, [onSyncRequired]);

  React.useEffect(() => {
    subscribeRef.current = subscribe;
  }, [subscribe]);

  React.useEffect(() => {
    if (!enabled || !subscriptionKey) {
      return;
    }

    let isDisposed = false;
    let cleanup: (() => void) | undefined;

    const initializeSubscription = async () => {
      try {
        const client = createSupabaseBrowserClient();
        const {
          data: { session },
        } = await client.auth.getSession();

        if (isDisposed) {
          return;
        }

        if (session?.access_token) {
          await client.realtime.setAuth(session.access_token);
        }

        if (isDisposed) {
          return;
        }

        cleanup = subscribeRef.current({
          client,
          onSyncRequired: () => syncCallbackRef.current(),
          onStatusChange: setConnectionState,
        });
      } catch {
        if (!isDisposed) {
          setConnectionState("error");
        }
      }
    };

    void initializeSubscription();

    return () => {
      isDisposed = true;
      cleanup?.();
    };
  }, [enabled, subscriptionKey]);

  return connectionState;
}
