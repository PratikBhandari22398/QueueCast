import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getStudentNavItems } from "@/components/student/student-nav";
import { TicketHistoryView } from "@/components/student/ticket-history-view";
import { requirePageRole } from "@/lib/auth/page-guard";
import { getStudentTicketHistory } from "@/services/ticket.service";

export const metadata: Metadata = {
  title: "Ticket History",
  description: "View your past and active QueueCast administrative queue tickets.",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 10;

export default async function StudentHistoryPage() {
  const session = await requirePageRole(["student"], "/student/history");
  const isApproved = session.profile.approval_status === "approved";
  const initialHistory = await getStudentTicketHistory(session.profile.id, 1, PAGE_SIZE);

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
            Ticket History
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review timestamps and outcomes for all tickets issued to your account.
          </p>
        </div>

        <TicketHistoryView
          initialItems={initialHistory.items}
          initialTotal={initialHistory.total}
          pageSize={PAGE_SIZE}
        />
      </div>
    </DashboardShell>
  );
}
