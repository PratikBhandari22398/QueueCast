"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, LogOut } from "lucide-react";
import { Button, getButtonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface NavLinkItem {
  href: string;
  sectionId: string;
  label: string;
}

interface NavbarMobileDrawerProps {
  navLinks: NavLinkItem[];
  pathname: string;
  activeSection: string;
  portal: { href: string; label: string } | null;
  signingOut: boolean;
  onSelectSection: (sectionId: string) => void;
  onClose: () => void;
  onSignOut: () => void;
}

function MobileDrawerAuthActions({
  portal,
  signingOut,
  onClose,
  onSignOut,
}: {
  portal: { href: string; label: string } | null;
  signingOut: boolean;
  onClose: () => void;
  onSignOut: () => void;
}): React.ReactElement {
  return (
    <div className="mt-3 flex flex-col gap-2.5 border-t-2 border-dashed border-foreground/30 pt-4">
      {portal ? (
        <>
          <Link
            href={portal.href}
            prefetch={false}
            onClick={onClose}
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
            onClick={onSignOut}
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
            onClick={onClose}
            className={getButtonClassName("secondary", "md", "w-full")}
          >
            Login
          </Link>
          <Link
            href="/register"
            prefetch={false}
            onClick={onClose}
            className={getButtonClassName("primary", "md", "w-full")}
          >
            Get Started
          </Link>
        </>
      )}
    </div>
  );
}

function isNavItemActive(item: NavLinkItem, pathname: string, activeSection: string): boolean {
  if (pathname !== "/") {
    return false;
  }
  return item.sectionId === "home" ? activeSection === "home" : activeSection === item.sectionId;
}

/**
 * Mobile dropdown navigation drawer with automatic focus management on open.
 */
export function NavbarMobileDrawer({
  navLinks,
  pathname,
  activeSection,
  portal,
  signingOut,
  onSelectSection,
  onClose,
  onSignOut,
}: NavbarMobileDrawerProps): React.ReactElement {
  const firstLinkRef = React.useRef<HTMLAnchorElement>(null);

  React.useEffect(() => {
    firstLinkRef.current?.focus();
  }, []);

  return (
    <div
      id="mobile-nav-menu"
      className="border-t-2 border-foreground bg-surface px-4 pb-5 pt-3 shadow-box md:hidden"
    >
      <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
        {navLinks.map((item, idx) => {
          const isActive = isNavItemActive(item, pathname, activeSection);
          return (
            <Link
              key={item.href}
              ref={idx === 0 ? firstLinkRef : undefined}
              href={item.href}
              onClick={() => {
                onSelectSection(item.sectionId);
                onClose();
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

        <MobileDrawerAuthActions
          portal={portal}
          signingOut={signingOut}
          onClose={onClose}
          onSignOut={onSignOut}
        />
      </nav>
    </div>
  );
}
