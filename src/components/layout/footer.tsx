import * as React from "react";
import Link from "next/link";
import { QueueCastLogo } from "@/components/brand/queuecast-logo";

interface FooterLinkItem {
  href: string;
  label: string;
  prefetch?: boolean;
}

const NAVIGATION_LINKS: FooterLinkItem[] = [
  { href: "/", label: "Home" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#features", label: "Features" },
  { href: "/#about", label: "About" },
];

const ACCESS_LINKS: FooterLinkItem[] = [
  { href: "/register", label: "Get Started" },
  { href: "/login", label: "Login" },
  { href: "/forgot-password", label: "Reset Password" },
];

const WORKSPACE_LINKS: FooterLinkItem[] = [
  { href: "/student", label: "Student Portal", prefetch: false },
  { href: "/staff", label: "Staff Desk", prefetch: false },
  { href: "/admin", label: "Admin Console", prefetch: false },
];

function FooterBrandColumn(): React.ReactElement {
  return (
    <div className="space-y-4 md:col-span-5">
      <Link
        href="/"
        aria-label="QueueCast home"
        className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        <QueueCastLogo size="sm" />
      </Link>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        Handcrafted campus queue coordination. Verified students join remotely, watch live counter
        progress, and walk in only when two turns remain ahead.
      </p>
      <div className="flex flex-wrap gap-2">
        <span className="rounded-lg border-2 border-foreground bg-lavender px-2.5 py-1 text-xs font-bold text-foreground shadow-box-sm">
          Verified Student Intake
        </span>
        <span className="rounded-lg border-2 border-foreground bg-background px-2.5 py-1 text-xs font-bold text-foreground shadow-box-sm">
          Two-Ahead Alerts
        </span>
      </div>
    </div>
  );
}

function FooterLinkColumn({
  title,
  links,
}: {
  title: string;
  links: FooterLinkItem[];
}): React.ReactElement {
  return (
    <div className="space-y-3">
      <h2 className="inline-block border-b-2 border-foreground pb-0.5 text-xs font-extrabold uppercase tracking-wider text-foreground">
        {title}
      </h2>
      <ul className="space-y-2.5 text-sm font-medium text-muted-foreground">
        {links.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              {...(item.prefetch === false ? { prefetch: false } : {})}
              className="transition-colors hover:text-foreground hover:underline"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Public site footer displaying QueueCast brand summary, sitemap links, and portal shortcuts.
 */
export function Footer(): React.ReactElement {
  return (
    <footer className="border-t-2 border-foreground bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <FooterBrandColumn />
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <FooterLinkColumn title="Navigation" links={NAVIGATION_LINKS} />
            <FooterLinkColumn title="Access" links={ACCESS_LINKS} />
            <FooterLinkColumn title="Workspaces" links={WORKSPACE_LINKS} />
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t-2 border-dashed border-foreground/40 pt-6 text-xs font-medium text-muted-foreground sm:flex-row sm:items-center">
          <p>QueueCast — Smart Campus Queue Management System.</p>
          <p>Role-Based Access Control · Deterministic Ticket Flow · WCAG-Focused UI</p>
        </div>
      </div>
    </footer>
  );
}
