"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, LogOut, Menu, X } from "lucide-react";
import { QueueCastLogo } from "@/components/brand/queuecast-logo";
import { NavbarMobileDrawer, type NavLinkItem } from "@/components/layout/navbar-mobile-drawer";
import { Button, getButtonClassName } from "@/components/ui/button";
import { useNavbarSession, type NavbarSessionUser } from "@/hooks/use-navbar-session";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

export type { NavbarSessionUser };

export interface NavbarProps {
  sessionUser?: NavbarSessionUser | null;
}

const NAV_SCROLL_TOP_RESET_PX = 160;
const NAV_SCROLLED_THRESHOLD_PX = 8;
const SECTION_OBSERVER_THRESHOLD = 0.05;

const NAV_LINKS: NavLinkItem[] = [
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

function useActiveHomeSection(pathname: string): [string, (id: string) => void] {
  const [activeSection, setActiveSection] = React.useState<string>("home");

  React.useEffect(() => {
    if (pathname !== "/") {
      return;
    }

    const targets = ["about", "how-it-works", "features"]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (targets.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < NAV_SCROLL_TOP_RESET_PX) {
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
      { rootMargin: "-22% 0px -55% 0px", threshold: SECTION_OBSERVER_THRESHOLD }
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [pathname]);

  return [activeSection, setActiveSection];
}

function useNavbarUiEffects(menuButtonRef: React.RefObject<HTMLButtonElement | null>) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [isScrolled, setIsScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > NAV_SCROLLED_THRESHOLD_PX);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
  }, [mobileMenuOpen, menuButtonRef]);

  return { mobileMenuOpen, setMobileMenuOpen, isScrolled };
}

function NavbarDesktopLinks({
  pathname,
  activeSection,
  onSelectSection,
}: {
  pathname: string;
  activeSection: string;
  onSelectSection: (sectionId: string) => void;
}): React.ReactElement {
  return (
    <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 md:flex">
      {NAV_LINKS.map((item) => {
        const isActive =
          pathname === "/" &&
          (item.sectionId === "home" ? activeSection === "home" : activeSection === item.sectionId);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => onSelectSection(item.sectionId)}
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
  );
}

function NavbarAuthControls({
  portal,
  pathname,
  signingOut,
  onSignOut,
}: {
  portal: { href: string; label: string } | null;
  pathname: string;
  signingOut: boolean;
  onSignOut: () => void;
}): React.ReactElement {
  return (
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
            onClick={onSignOut}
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
  );
}

async function signOutNavbarRequest(): Promise<boolean> {
  try {
    const response = await fetch("/api/v1/auth/logout", { method: "POST" });
    await response.text().catch(() => undefined);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Top site navigation bar adapting links to authentication status and role portal.
 */
export function Navbar({ sessionUser = null }: NavbarProps): React.ReactElement {
  const pathname = usePathname();
  const { currentUser, clearSession } = useNavbarSession(sessionUser, pathname);
  const [activeSection, setActiveSection] = useActiveHomeSection(pathname);
  const [signingOut, setSigningOut] = React.useState(false);
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);
  const { mobileMenuOpen, setMobileMenuOpen, isScrolled } = useNavbarUiEffects(menuButtonRef);

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    const ok = await signOutNavbarRequest();
    if (!ok) {
      setSigningOut(false);
      return;
    }
    clearSession();
    setMobileMenuOpen(false);
    window.location.assign("/login");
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
        <NavbarDesktopLinks
          pathname={pathname}
          activeSection={activeSection}
          onSelectSection={setActiveSection}
        />
        <NavbarAuthControls
          portal={portal}
          pathname={pathname}
          signingOut={signingOut}
          onSignOut={() => void handleSignOut()}
        />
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
        <NavbarMobileDrawer
          navLinks={NAV_LINKS}
          pathname={pathname}
          activeSection={activeSection}
          portal={portal}
          signingOut={signingOut}
          onSelectSection={setActiveSection}
          onClose={() => setMobileMenuOpen(false)}
          onSignOut={() => void handleSignOut()}
        />
      ) : null}
    </header>
  );
}
