import * as React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV_ITEMS } from "@/components/staff/staff-nav";
import { StaffOverviewDashboard } from "@/components/staff/staff-overview-dashboard";
import { requirePageRole } from "@/lib/auth/page-guard";
import { listStaffAssignedQueues } from "@/services/staff.service";

export const metadata: Metadata = {
  title: "Office Staff Workspace",
  description: "QueueCast office staff queue assignment and live counter workspace.",
  robots: { index: false, follow: false },
};

export default async function StaffPortalPage(): Promise<React.ReactElement> {
  const session = await requirePageRole(["staff"], "/staff");
  const assignedQueues = await listStaffAssignedQueues(session.profile.id);

  return (
    <DashboardShell
      user={{
        fullName: session.profile.full_name,
        collegeEmail: session.profile.college_email,
        role: session.profile.role,
        approvalStatus: session.profile.approval_status,
      }}
      navItems={STAFF_NAV_ITEMS}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Office Staff Counter Workspace
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Select an assigned campus queue to call waiting students and update service status in
            real time.
          </p>
        </div>

        <StaffOverviewDashboard staffId={session.profile.id} initialQueues={assignedQueues} />
      </div>
    </DashboardShell>
  );
}
