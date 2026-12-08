"use client";

import * as React from "react";
import type { UserRole } from "@/types";

export interface NavbarSessionUser {
  id?: string;
  fullName: string;
  role: UserRole;
}

function hasBrowserSupabaseCookie(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.cookie.split(";").some((entry) => entry.trim().startsWith("sb-"));
}

/**
 * Synchronizes navbar session identity with cookie presence and client auth state updates.
 */
export function useNavbarSession(sessionUser: NavbarSessionUser | null, pathname: string) {
  const [currentUser, setCurrentUser] = React.useState<NavbarSessionUser | null>(sessionUser);
  const currentUserRef = React.useRef<NavbarSessionUser | null>(sessionUser);

  React.useEffect(() => {
    setCurrentUser(sessionUser);
    currentUserRef.current = sessionUser;
  }, [sessionUser]);

  React.useEffect(() => {
    let isCancelled = false;
    let unsubscribeAuth: (() => void) | undefined;

    const syncNavbarSession = async (forceRefresh = false) => {
      try {
        if (!hasBrowserSupabaseCookie()) {
          if (currentUserRef.current !== null) {
            setCurrentUser(null);
            currentUserRef.current = null;
          }
          return;
        }

        if (!forceRefresh && currentUserRef.current?.id) {
          return;
        }

        const response = await fetch("/api/v1/auth/session", { cache: "no-store" });
        if (isCancelled) {
          return;
        }
        if (response.status === 401) {
          setCurrentUser(null);
          currentUserRef.current = null;
          return;
        }
        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as {
          success: boolean;
          data?: { user?: { id: string; fullName: string; role: UserRole } };
        };
        if (!isCancelled && payload.success && payload.data?.user) {
          const nextUser: NavbarSessionUser = {
            id: payload.data.user.id,
            fullName: payload.data.user.fullName,
            role: payload.data.user.role,
          };
          setCurrentUser(nextUser);
          currentUserRef.current = nextUser;
        }
      } catch {
        // Keep last verified navbar state on transient client error.
      }
    };

    void syncNavbarSession();

    if (hasBrowserSupabaseCookie()) {
      void import("@/lib/db/supabase-browser")
        .then(({ createSupabaseBrowserClient }) => {
          if (isCancelled) {
            return;
          }
          const client = createSupabaseBrowserClient();
          const {
            data: { subscription },
          } = client.auth.onAuthStateChange((event) => {
            if (event === "SIGNED_OUT") {
              setCurrentUser(null);
              currentUserRef.current = null;
            } else if (
              event === "SIGNED_IN" ||
              event === "USER_UPDATED" ||
              event === "TOKEN_REFRESHED"
            ) {
              void syncNavbarSession(true);
            }
          });
          unsubscribeAuth = () => subscription.unsubscribe();
        })
        .catch(() => {
          // Ignore optional realtime auth listener if browser client fails.
        });
    }

    const handlePageShow = () => {
      void syncNavbarSession(true);
    };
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
