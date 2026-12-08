"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, LogOut, Menu, X } from "lucide-react";
import { QueueCastLogo } from "@/components/brand/queuecast-logo";
import { Button, getButtonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

function hasBrowserSupabaseCookie(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.cookie.split(";").some((entry) => entry.trim().startsWith("sb-"));
}

export interface NavbarSessionUser {
  id?: string;
  fullName: string;
  role: UserRole;
}

export interface NavbarProps {
  sessionUser?: NavbarSessionUser | null;
}

interface NavLinkItem {
  href: string;
  sectionId: string;
  label: string;
}

const navLinks: NavLinkItem[] = [
  { href: "/", sectionId: "home", label: "Home" },
  { href: "/#how-it-works", sectionId: "how-it-works", label: "How It Works" },
  { href: "/#features", sectionId: "features", label: "Features" },
  { href: "/#about", sectionId: "about", label: "About" },
];

function getPortalMeta(role: UserRole): { href: string; label: string } {
  switch (role) {
    case "admin":
      return { href: "/admin", label: "Admin Console" };
    case "staff":
      return { href: "/staff", label: "Staff Desk" };
    case "student":
      return { href: "/student", label: "Student Portal" };
  }
}

export function Navbar({ sessionUser = null }: NavbarProps) {
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = React.useState<NavbarSessionUser | null>(sessionUser);
  const currentUserRef = React.useRef<NavbarSessionUser | null>(sessionUser);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [activeSection, setActiveSection] = React.useState<string>("home");
  const [signingOut, setSigningOut] = React.useState(false);
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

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

    // Only load the browser Supabase SDK when an active auth cookie exists so
    // anonymous public pages incur zero extra bundle parsing or TBT overhead.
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

  React.useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    if (pathname !== "/") {
      return;
    }

    const observedIds = ["about", "how-it-works", "features"];
    const targets = observedIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (targets.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 160) {
          setActiveSection("home");
          return;
        }
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-22% 0px -55% 0px", threshold: 0.05 }
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [pathname]);

  React.useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const response = await fetch("/api/v1/auth/logout", { method: "POST" });
      await response.text().catch(() => undefined);
      if (!response.ok) {
        setSigningOut(false);
        return;
      }
      setCurrentUser(null);
      currentUserRef.current = null;
      setMobileMenuOpen(false);
      window.location.assign("/login");
    } catch {
      setSigningOut(false);
    }
  }

  const portal = currentUser ? getPortalMeta(currentUser.role) : null;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b-2 border-foreground bg-background transition-shadow duration-100",
        isScrolled && "shadow-[0_3px_0_0_rgba(17,17,17,0.1)]"
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-1/2 focus:top-[76px] focus:z-50 focus:-translate-x-1/2 focus:rounded-lg focus:border-2 focus:border-foreground focus:bg-lavender focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-foreground focus:shadow-box"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          prefetch={false}
          aria-label="QueueCast home"
          className="inline-flex shrink-0 items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <QueueCastLogo size="md" />
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 md:flex">
          {navLinks.map((item) => {
            const isActive =
              (item.sectionId === "home" && pathname === "/" && activeSection === "home") ||
              (item.sectionId !== "home" && pathname === "/" && activeSection === item.sectionId);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setActiveSection(item.sectionId)}
                className={cn(
                  "whitespace-nowrap rounded-lg border-2 px-3 py-1.5 text-sm font-semibold transition-colors duration-100",
                  isActive
                    ? "border-foreground bg-lavender text-foreground shadow-box-sm"
                    : "border-transparent text-foreground/85 hover:border-foreground hover:bg-surface"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          {portal ? (
            <>
              <Link
                href={portal.href}
                prefetch={false}
                className={getButtonClassName("accent", "sm", "whitespace-nowrap")}
              >
                <span>{portal.label}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="whitespace-nowrap"
                onClick={handleSignOut}
                disabled={signingOut}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                prefetch={false}
                className={getButtonClassName(
                  pathname === "/login" ? "accent" : "secondary",
                  "sm",
                  "whitespace-nowrap"
                )}
              >
                Login
              </Link>
              <Link
                href="/register"
                prefetch={false}
                className={getButtonClassName("primary", "sm", "whitespace-nowrap")}
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-menu"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground bg-surface text-foreground shadow-box-sm transition-all hover:bg-lavender focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 md:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen ? (
        <div
          id="mobile-nav-menu"
          className="border-t-2 border-foreground bg-surface px-4 pb-5 pt-3 shadow-box md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            {navLinks.map((item) => {
              const isActive =
                (item.sectionId === "home" && pathname === "/" && activeSection === "home") ||
                (item.sectionId !== "home" && pathname === "/" && activeSection === item.sectionId);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setActiveSection(item.sectionId);
                    setMobileMenuOpen(false);
                  }}
                  className={cn(
                    "rounded-xl border-2 px-3.5 py-2.5 text-sm font-semibold transition-colors",
                    isActive
                      ? "border-foreground bg-lavender text-foreground shadow-box-sm"
                      : "border-transparent text-foreground hover:border-foreground hover:bg-surface-muted"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 flex flex-col gap-2.5 border-t-2 border-dashed border-foreground/30 pt-4">
              {portal ? (
                <>
                  <Link
                    href={portal.href}
                    prefetch={false}
                    onClick={() => setMobileMenuOpen(false)}
                    className={getButtonClassName("accent", "md", "w-full")}
                  >
                    <span>{portal.label}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    className="w-full"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    prefetch={false}
                    onClick={() => setMobileMenuOpen(false)}
                    className={getButtonClassName("secondary", "md", "w-full")}
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    prefetch={false}
                    onClick={() => setMobileMenuOpen(false)}
                    className={getButtonClassName("primary", "md", "w-full")}
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
