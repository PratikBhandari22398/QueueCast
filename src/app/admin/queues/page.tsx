import type { Metadata } from "next";
import { ADMIN_NAV_ITEMS } from "@/components/admin/admin-nav";
import { QueueManager } from "@/components/admin/queue-manager";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requirePageRole } from "@/lib/auth/page-guard";
import { listAdminQueues, listEligibleStaffMembers } from "@/services/queue.service";

export const metadata: Metadata = {
  title: "Manage Campus Queues",
  description: "Create, configure, activate, and monitor QueueCast administrative queues.",
  robots: { index: false, follow: false },
};

export default async function AdminQueuesPage() {
  const session = await requirePageRole(["admin"], "/admin/queues");
  const [initialQueues, eligibleStaff] = await Promise.all([
    listAdminQueues(),
    listEligibleStaffMembers(),
  ]);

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
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Queue Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create office queues, configure ticket prefixes, assign office staff, and control queue
            availability.
          </p>
        </div>

        <QueueManager initialQueues={initialQueues} eligibleStaff={eligibleStaff} />
      </div>
    </DashboardShell>
  );
}
