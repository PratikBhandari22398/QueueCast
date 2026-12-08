"use client";

import * as React from "react";
import type { UserRole } from "@/types";

export interface NavbarSessionUser {
  id?: string;
  fullName: string;
  role: UserRole;
}

const HTTP_UNAUTHORIZED = 401;

function hasBrowserSupabaseCookie(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.cookie.split(";").some((entry) => entry.trim().startsWith("sb-"));
}

async function fetchNavbarSessionUser(): Promise<
  { status: "signed_out" } | { status: "user"; user: NavbarSessionUser } | { status: "unchanged" }
> {
  try {
    const response = await fetch("/api/v1/auth/session", { cache: "no-store" });
    if (response.status === HTTP_UNAUTHORIZED) {
      return { status: "signed_out" };
    }
    if (!response.ok) {
      return { status: "unchanged" };
    }
    const payload = (await response.json()) as {
      success: boolean;
      data?: { user?: { id: string; fullName: string; role: UserRole } };
    };
    const user = payload.success ? payload.data?.user : undefined;
    if (!user) {
      return { status: "unchanged" };
    }
    return {
      status: "user",
      user: { id: user.id, fullName: user.fullName, role: user.role },
    };
  } catch {
    return { status: "unchanged" };
  }
}

function attachSupabaseAuthListener(
  isCancelled: () => boolean,
  onSignedOut: () => void,
  onRefresh: () => void
): Promise<(() => void) | undefined> {
  return import("@/lib/db/supabase-browser")
    .then(({ createSupabaseBrowserClient }) => {
      if (isCancelled()) {
        return undefined;
      }
      const client = createSupabaseBrowserClient();
      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") {
          onSignedOut();
          return;
        }
        if (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
          onRefresh();
        }
      });
      return () => subscription.unsubscribe();
    })
    .catch(() => undefined);
}

/**
 * Synchronizes navbar session identity with cookie presence and client auth state updates.
 */
export function useNavbarSession(
  sessionUser: NavbarSessionUser | null,
  pathname: string
): { currentUser: NavbarSessionUser | null; clearSession: () => void } {
  const [currentUser, setCurrentUser] = React.useState<NavbarSessionUser | null>(sessionUser);
  const currentUserRef = React.useRef<NavbarSessionUser | null>(sessionUser);

  React.useEffect(() => {
    setCurrentUser(sessionUser);
    currentUserRef.current = sessionUser;
  }, [sessionUser]);

  React.useEffect(() => {
    let isCancelled = false;
    let unsubscribeAuth: (() => void) | undefined;

    const applySessionUpdate = (nextUser: NavbarSessionUser | null) => {
      setCurrentUser(nextUser);
      currentUserRef.current = nextUser;
    };

    const syncNavbarSession = async (forceRefresh = false): Promise<void> => {
      if (!hasBrowserSupabaseCookie()) {
        if (currentUserRef.current !== null) {
          applySessionUpdate(null);
        }
        return;
      }
      if (!forceRefresh && currentUserRef.current?.id) {
        return;
      }
      const outcome = await fetchNavbarSessionUser();
      if (isCancelled || outcome.status === "unchanged") {
        return;
      }
      applySessionUpdate(outcome.status === "signed_out" ? null : outcome.user);
    };

    void syncNavbarSession();

    if (hasBrowserSupabaseCookie()) {
      void attachSupabaseAuthListener(
        () => isCancelled,
        () => applySessionUpdate(null),
        () => void syncNavbarSession(true)
      ).then((unsub) => {
        unsubscribeAuth = unsub;
      });
    }

    const handlePageShow = () => void syncNavbarSession(true);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      isCancelled = true;
      unsubscribeAuth?.();
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [pathname]);

  const clearSession = React.useCallback(() => {
    setCurrentUser(null);
    currentUserRef.current = null;
  }, []);

  return { currentUser, clearSession };
}
