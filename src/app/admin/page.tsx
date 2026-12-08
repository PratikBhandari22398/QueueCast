import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ClipboardCheck, Clock, Layers } from "lucide-react";
import { ADMIN_NAV_ITEMS } from "@/components/admin/admin-nav";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageRole } from "@/lib/auth/page-guard";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";

export const metadata: Metadata = {
  title: "Administrator Console",
  description: "QueueCast administrator verification overview and audit trail.",
  robots: { index: false, follow: false },
};

export default async function AdminPortalPage() {
  const session = await requirePageRole(["admin"], "/admin");
  const supabase = await createSupabaseServerClient();

  const [pendingRes, approvedRes, queuesRes, auditRes] = await Promise.all([
    supabase
      .from("student_verifications")
      .select("id", { count: "exact", head: true })
      .eq("decision", "pending"),
    supabase
      .from("student_verifications")
      .select("id", { count: "exact", head: true })
      .eq("decision", "approved"),
    supabase.from("queues").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase
      .from("audit_logs")
      .select("id, action, target_type, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const pendingCount = pendingRes.count ?? 0;
  const approvedCount = approvedRes.count ?? 0;
  const activeQueueCount = queuesRes.count ?? 0;
  const recentAuditLogs = auditRes.data ?? [];

  return (
    <DashboardShell
      user={{
        fullName: session.profile.full_name,
        collegeEmail: session.profile.college_email,
        role: session.profile.role,
        approvalStatus: session.profile.approval_status,
      }}
      navItems={ADMIN_NAV_ITEMS}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Administrator Console
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Verify student registrations and monitor governance activity across QueueCast.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/queues" className={getButtonClassName("outline", "md")}>
              <Layers className="mr-2 h-4 w-4" aria-hidden="true" />
              Manage Queues
            </Link>
            <Link href="/admin/verifications" className={getButtonClassName("primary", "md")}>
              <ClipboardCheck className="mr-2 h-4 w-4" aria-hidden="true" />
              Review Verifications ({pendingCount})
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-warning" aria-hidden="true" />
                Pending Verifications
              </CardDescription>
              <CardTitle className="text-3xl">{pendingCount}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Students awaiting ID review before queue access.
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                Approved Students
              </CardDescription>
              <CardTitle className="text-3xl">{approvedCount}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Verified student accounts eligible for campus queues.
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                Active Queues
              </CardDescription>
              <CardTitle className="text-3xl">{activeQueueCount}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Open campus counters currently accepting approved student tickets.
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Audit Events</CardTitle>
            <CardDescription>
              Real-time log of persisted security and verification actions from PostgreSQL.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentAuditLogs.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface-muted p-4 text-sm text-muted-foreground">
                No audit events recorded yet. Configure <code>SUPABASE_SECRET_KEY</code> on the
                server to persist verification and authentication audit trails.
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {recentAuditLogs.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="font-mono font-medium text-foreground">{entry.action}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({entry.target_type})
                      </span>
                    </div>
                    <time suppressHydrationWarning className="text-xs text-muted-foreground">
                      {new Date(entry.created_at).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
