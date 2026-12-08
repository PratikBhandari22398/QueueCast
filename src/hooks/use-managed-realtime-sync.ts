"use client";

import * as React from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/db/supabase-browser";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";
import type { Database } from "@/types/database";

type SubscribeHandler = (params: {
  client: SupabaseClient<Database>;
  onSyncRequired: () => void;
  onStatusChange: (status: RealtimeConnectionState) => void;
}) => () => void;

interface UseManagedRealtimeSyncOptions {
  enabled: boolean;
  subscriptionKey: string;
  onSyncRequired: () => void;
  subscribe: SubscribeHandler;
}

async function startAuthenticatedRealtimeChannel(params: {
  isDisposed: () => boolean;
  subscribe: () => SubscribeHandler;
  onSyncRequired: () => void;
  onStatusChange: (status: RealtimeConnectionState) => void;
}): Promise<(() => void) | undefined> {
  try {
    const client = createSupabaseBrowserClient();
    const {
      data: { session },
    } = await client.auth.getSession();

    if (params.isDisposed()) {
      return undefined;
    }
    if (session?.access_token) {
      await client.realtime.setAuth(session.access_token);
    }
    if (params.isDisposed()) {
      return undefined;
    }

    return params.subscribe()({
      client,
      onSyncRequired: params.onSyncRequired,
      onStatusChange: params.onStatusChange,
    });
  } catch {
    if (!params.isDisposed()) {
      params.onStatusChange("error");
    }
    return undefined;
  }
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

    let disposed = false;
    let cleanup: (() => void) | undefined;

    void startAuthenticatedRealtimeChannel({
      isDisposed: () => disposed,
      subscribe: () => subscribeRef.current,
      onSyncRequired: () => syncCallbackRef.current(),
      onStatusChange: setConnectionState,
    }).then((teardown) => {
      cleanup = teardown;
    });

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [enabled, subscriptionKey]);

  return connectionState;
}
