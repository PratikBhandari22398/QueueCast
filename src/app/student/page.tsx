import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, Clock } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getStudentNavItems } from "@/components/student/student-nav";
import { StudentQueueDashboard } from "@/components/student/student-queue-dashboard";
import { getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageRole } from "@/lib/auth/page-guard";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { listUserNotifications } from "@/services/notification.service";
import { listActiveQueuesForApprovedStudent } from "@/services/queue.service";
import {
  getRejoinableSkippedTickets,
  getStudentActiveTickets,
  getStudentTicketHistory,
} from "@/services/ticket.service";

export const metadata: Metadata = {
  title: "Student Portal",
  description: "QueueCast student queue joining, live ticket position, and notifications.",
  robots: { index: false, follow: false },
};

export default async function StudentPortalPage() {
  const session = await requirePageRole(["student"], "/student");
  const supabase = await createSupabaseServerClient();

  const isApproved = session.profile.approval_status === "approved";

  if (!isApproved) {
    const { data: verification } = await supabase
      .from("student_verifications")
      .select("student_id_number, rejection_reason")
      .eq("student_id", session.profile.id)
      .maybeSingle();

    return (
      <DashboardShell
        user={{
          fullName: session.profile.full_name,
          collegeEmail: session.profile.college_email,
          role: session.profile.role,
          approvalStatus: session.profile.approval_status,
        }}
        navItems={getStudentNavItems(false)}
      >
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Student Portal
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your verified campus identity and access digital administrative queues.
            </p>
          </div>

          <Card className="border-warning/40">
            <CardHeader>
              <div className="flex items-center gap-2">
                {session.profile.approval_status === "rejected" ? (
                  <AlertCircle className="h-5 w-5 text-danger" aria-hidden="true" />
                ) : (
                  <Clock className="h-5 w-5 text-warning" aria-hidden="true" />
                )}
                <CardTitle>
                  {session.profile.approval_status === "rejected"
                    ? "Student Verification Rejected"
                    : "Administrator Verification Required"}
                </CardTitle>
              </div>
              <CardDescription>
                {session.profile.approval_status === "rejected"
                  ? "Your account is currently blocked from joining campus queues."
                  : "Your account is pending administrator verification of your Student ID."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {verification?.rejection_reason ? (
                <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                  <strong>Reason provided:</strong> {verification.rejection_reason}
                </div>
              ) : null}

              <div className="rounded-lg border border-border bg-surface-muted p-4 text-sm text-muted-foreground">
                Queue joining and live turn notifications unlock automatically once a campus
                administrator verifies your Student ID number (
                <span className="font-mono font-medium text-foreground">
                  {verification?.student_id_number ?? "Pending"}
                </span>
                ).
              </div>

              <div>
                <Link href="/student/profile" className={getButtonClassName("outline", "sm")}>
                  View Profile & Verification Details
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </DashboardShell>
    );
  }

  const [queues, activeTickets, rejoinableSkipped, notificationFeed, recentHistory] =
    await Promise.all([
      listActiveQueuesForApprovedStudent(session.profile.id),
      getStudentActiveTickets(session.profile.id),
      getRejoinableSkippedTickets(session.profile.id),
      listUserNotifications(session.profile.id, false, 1, 10),
      getStudentTicketHistory(session.profile.id, 1, 5),
    ]);

  return (
    <DashboardShell
      user={{
        fullName: session.profile.full_name,
        collegeEmail: session.profile.college_email,
        role: session.profile.role,
        approvalStatus: session.profile.approval_status,
      }}
      navItems={getStudentNavItems(true)}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Student Queue Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Join active campus office queues, track your live ticket position, and watch for
            two-ahead turn alerts.
          </p>
        </div>

        <StudentQueueDashboard
          studentId={session.profile.id}
          initialQueues={queues}
          initialActiveTickets={activeTickets}
          initialRejoinableSkipped={rejoinableSkipped}
          initialRecentHistory={recentHistory.items}
          initialNotifications={notificationFeed.items}
          initialUnreadCount={notificationFeed.unreadCount}
        />
      </div>
    </DashboardShell>
  );
}
