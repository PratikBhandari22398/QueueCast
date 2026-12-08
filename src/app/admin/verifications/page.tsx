import type { Metadata } from "next";
import { ADMIN_NAV_ITEMS } from "@/components/admin/admin-nav";
import { VerificationManager } from "@/components/admin/verification-manager";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requirePageRole } from "@/lib/auth/page-guard";
import { listStudentVerifications } from "@/services/verification.service";

export const metadata: Metadata = {
  title: "Student Verifications",
  description: "Approve or reject pending QueueCast student ID registrations.",
  robots: { index: false, follow: false },
};

export default async function AdminVerificationsPage() {
  const session = await requirePageRole(["admin"], "/admin/verifications");
  const initialData = await listStudentVerifications("pending", 1, 20);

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
            Student Verifications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Verify Student ID numbers and college emails before granting queue access.
          </p>
        </div>

        <VerificationManager initialItems={initialData.items} initialTotal={initialData.total} />
      </div>
    </DashboardShell>
  );
}
