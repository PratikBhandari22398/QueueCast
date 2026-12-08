import type { Metadata } from "next";
import { ADMIN_NAV_ITEMS } from "@/components/admin/admin-nav";
import { UserRoleManager } from "@/components/admin/user-role-manager";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requirePageRole } from "@/lib/auth/page-guard";
import { listManagedUsers } from "@/services/user-admin.service";

export const metadata: Metadata = {
  title: "Staff & Users",
  description: "Manage QueueCast Office Staff role onboarding and user directory.",
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage() {
  const session = await requirePageRole(["admin"], "/admin/users");
  const initialUsers = await listManagedUsers({ roleFilter: "all", page: 1, limit: 20 });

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
            Staff & User Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Promote approved campus accounts to Office Staff before assigning them to office queues.
          </p>
        </div>

        <UserRoleManager
          currentAdminId={session.profile.id}
          initialItems={initialUsers.items}
          initialTotal={initialUsers.total}
        />
      </div>
    </DashboardShell>
  );
}
