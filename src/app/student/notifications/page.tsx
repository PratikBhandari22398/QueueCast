import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { NotificationCenter } from "@/components/student/notification-center";
import { getStudentNavItems } from "@/components/student/student-nav";
import { requirePageRole } from "@/lib/auth/page-guard";
import { listUserNotifications } from "@/services/notification.service";

export const metadata: Metadata = {
  title: "Notifications",
  description: "View QueueCast two-ahead turn alerts and ticket status notifications.",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 15;

export default async function StudentNotificationsPage() {
  const session = await requirePageRole(["student"], "/student/notifications");
  const isApproved = session.profile.approval_status === "approved";
  const initialFeed = await listUserNotifications(session.profile.id, false, 1, PAGE_SIZE);

  return (
    <DashboardShell
      user={{
        fullName: session.profile.full_name,
        collegeEmail: session.profile.college_email,
        role: session.profile.role,
        approvalStatus: session.profile.approval_status,
      }}
      navItems={getStudentNavItems(isApproved)}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Stay alerted when two students remain ahead of your ticket or when office staff call
            your turn.
          </p>
        </div>

        <NotificationCenter
          studentId={session.profile.id}
          initialItems={initialFeed.items}
          initialTotal={initialFeed.total}
          initialUnreadCount={initialFeed.unreadCount}
          pageSize={PAGE_SIZE}
        />
      </div>
    </DashboardShell>
  );
}
