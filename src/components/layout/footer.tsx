import Link from "next/link";
import { QueueCastLogo } from "@/components/brand/queuecast-logo";

export function Footer() {
  return (
    <footer className="border-t-2 border-foreground bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <Link
              href="/"
              aria-label="QueueCast home"
              className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <QueueCastLogo size="sm" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Handcrafted campus queue coordination. Verified students join remotely, watch live
              counter progress, and walk in only when two turns remain ahead.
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

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-3">
              <h2 className="inline-block border-b-2 border-foreground pb-0.5 text-xs font-extrabold uppercase tracking-wider text-foreground">
                Navigation
              </h2>
              <ul className="space-y-2.5 text-sm font-medium text-muted-foreground">
                <li>
                  <Link
                    href="/"
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Home
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#how-it-works"
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#features"
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Features
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#about"
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    About
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="inline-block border-b-2 border-foreground pb-0.5 text-xs font-extrabold uppercase tracking-wider text-foreground">
                Access
              </h2>
              <ul className="space-y-2.5 text-sm font-medium text-muted-foreground">
                <li>
                  <Link
                    href="/register"
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Get Started
                  </Link>
                </li>
                <li>
                  <Link
                    href="/login"
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Login
                  </Link>
                </li>
                <li>
                  <Link
                    href="/forgot-password"
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Reset Password
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="inline-block border-b-2 border-foreground pb-0.5 text-xs font-extrabold uppercase tracking-wider text-foreground">
                Workspaces
              </h2>
              <ul className="space-y-2.5 text-sm font-medium text-muted-foreground">
                <li>
                  <Link
                    href="/student"
                    prefetch={false}
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Student Portal
                  </Link>
                </li>
                <li>
                  <Link
                    href="/staff"
                    prefetch={false}
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Staff Desk
                  </Link>
                </li>
                <li>
                  <Link
                    href="/admin"
                    prefetch={false}
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    Admin Console
                  </Link>
                </li>
              </ul>
            </div>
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
