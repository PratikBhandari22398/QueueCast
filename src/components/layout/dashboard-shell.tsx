"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { QueueCastLogo } from "@/components/brand/queuecast-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ApprovalStatus, UserRole } from "@/types";

export interface DashboardNavItem {
  href: string;
  label: string;
}

interface DashboardUser {
  fullName: string;
  collegeEmail: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
}

interface DashboardShellProps {
  user: DashboardUser;
  navItems: DashboardNavItem[];
  children: React.ReactNode;
}

function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "admin":
      return "Administrator";
    case "staff":
      return "Office Staff";
    case "student":
      return "Student";
  }
}

function getApprovalBadge(status: ApprovalStatus): {
  label: string;
  variant: "success" | "warning" | "danger";
} {
  switch (status) {
    case "approved":
      return { label: "Verified Student", variant: "success" };
    case "rejected":
      return { label: "Verification Rejected", variant: "danger" };
    case "pending":
      return { label: "Pending Approval", variant: "warning" };
  }
}

async function performLogoutRequest(): Promise<string | null> {
  try {
    const response = await fetch("/api/v1/auth/logout", { method: "POST" });
    await response.text().catch(() => undefined);
    if (!response.ok) {
      return "Unable to sign out. Please try again.";
    }
    return null;
  } catch {
    return "Network error while signing out.";
  }
}

function PortalDesktopNav({
  navItems,
  pathname,
}: {
  navItems: DashboardNavItem[];
  pathname: string;
}): React.ReactElement {
  return (
    <nav aria-label="Portal navigation" className="hidden items-center gap-1 md:flex">
      {navItems.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-lg border-2 px-3 py-1.5 text-sm font-semibold transition-colors duration-100",
              isActive
                ? "border-foreground bg-lavender text-foreground shadow-box-sm"
                : "border-transparent text-muted-foreground hover:border-foreground hover:bg-surface hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function PortalUserActions({
  user,
  approvalBadge,
  signingOut,
  onSignOut,
}: {
  user: DashboardUser;
  approvalBadge: ReturnType<typeof getApprovalBadge> | null;
  signingOut: boolean;
  onSignOut: () => void;
}): React.ReactElement {
  return (
    <div className="hidden items-center gap-3 md:flex">
      <div className="flex items-center gap-2">
        <Badge variant="primary">
          <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
          {getRoleLabel(user.role)}
        </Badge>
        {approvalBadge ? (
          <Badge variant={approvalBadge.variant}>{approvalBadge.label}</Badge>
        ) : null}
      </div>

      <div className="hidden text-right lg:block">
        <p className="text-sm font-medium leading-tight text-foreground">{user.fullName}</p>
        <p className="text-xs text-muted-foreground">{user.collegeEmail}</p>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="whitespace-nowrap"
        onClick={onSignOut}
        disabled={signingOut}
      >
        <LogOut className="mr-1.5 h-4 w-4" aria-hidden="true" />
        {signingOut ? "Signing out..." : "Sign Out"}
      </Button>
    </div>
  );
}

function PortalMobileDrawer({
  user,
  approvalBadge,
  navItems,
  pathname,
  signingOut,
  onClose,
  onSignOut,
}: {
  user: DashboardUser;
  approvalBadge: ReturnType<typeof getApprovalBadge> | null;
  navItems: DashboardNavItem[];
  pathname: string;
  signingOut: boolean;
  onClose: () => void;
  onSignOut: () => void;
}): React.ReactElement {
  return (
    <div
      id="portal-mobile-nav"
      className="border-t-2 border-foreground bg-surface px-4 py-4 shadow-box md:hidden"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2 border-b-2 border-dashed border-foreground/30 pb-3">
        <Badge variant="primary">{getRoleLabel(user.role)}</Badge>
        {approvalBadge ? (
          <Badge variant={approvalBadge.variant}>{approvalBadge.label}</Badge>
        ) : null}
        <div className="w-full pt-1">
          <p className="text-sm font-medium text-foreground">{user.fullName}</p>
          <p className="text-xs text-muted-foreground">{user.collegeEmail}</p>
        </div>
      </div>

      <nav aria-label="Mobile portal navigation" className="flex flex-col gap-1.5">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium",
                isActive ? "bg-primary/10 text-primary" : "text-foreground hover:bg-surface-muted"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-3 border-t border-border pt-3">
        <Button
          type="button"
          variant="outline"
          size="md"
          className="w-full"
          onClick={onSignOut}
          disabled={signingOut}
        >
          <LogOut className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {signingOut ? "Signing out..." : "Sign Out"}
        </Button>
      </div>
    </div>
  );
}

/**
 * Shared portal layout shell providing role-specific navigation links, identity badges, and logout.
 */
export function DashboardShell({
  user,
  navItems,
  children,
}: DashboardShellProps): React.ReactElement {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [signOutError, setSignOutError] = React.useState<string | null>(null);

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    setSignOutError(null);
    const error = await performLogoutRequest();
    if (error) {
      setSignOutError(error);
      setSigningOut(false);
      return;
    }
    window.location.assign("/login");
  }

  const approvalBadge = user.role === "student" ? getApprovalBadge(user.approvalStatus) : null;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-1/2 focus:top-[76px] focus:z-50 focus:-translate-x-1/2 focus:rounded-lg focus:border-2 focus:border-foreground focus:bg-lavender focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-foreground focus:shadow-box"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b-2 border-foreground bg-background">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 lg:gap-5">
            <Link
              href="/"
              prefetch={false}
              aria-label="QueueCast home"
              className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <QueueCastLogo size="md" />
            </Link>
            <PortalDesktopNav navItems={navItems} pathname={pathname} />
          </div>

          <PortalUserActions
            user={user}
            approvalBadge={approvalBadge}
            signingOut={signingOut}
            onSignOut={() => void handleSignOut()}
          />

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="portal-mobile-nav"
            aria-label={mobileOpen ? "Close portal menu" : "Open portal menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground bg-surface text-foreground shadow-box-sm hover:bg-lavender md:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileOpen ? (
          <PortalMobileDrawer
            user={user}
            approvalBadge={approvalBadge}
            navItems={navItems}
            pathname={pathname}
            signingOut={signingOut}
            onClose={() => setMobileOpen(false)}
            onSignOut={() => void handleSignOut()}
          />
        ) : null}
      </header>

      {signOutError ? (
        <div role="alert" className="mx-auto mt-4 w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">
            {signOutError}
          </p>
        </div>
      ) : null}

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
