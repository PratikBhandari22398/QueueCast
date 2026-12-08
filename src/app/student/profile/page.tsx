import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { MaskedStudentId } from "@/components/student/masked-student-id";
import { ProfileEditor } from "@/components/student/profile-editor";
import { getStudentNavItems } from "@/components/student/student-nav";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageRole } from "@/lib/auth/page-guard";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import type { ApprovalStatus } from "@/types";

export const metadata: Metadata = {
  title: "My Student Profile",
  description: "View your student verification record and update your QueueCast profile.",
  robots: { index: false, follow: false },
};

function getStatusVariant(status: ApprovalStatus): "success" | "warning" | "danger" {
  switch (status) {
    case "approved":
      return "success";
    case "rejected":
      return "danger";
    case "pending":
      return "warning";
  }
}

export default async function StudentProfilePage() {
  const session = await requirePageRole(["student"], "/student/profile");
  const supabase = await createSupabaseServerClient();

  const { data: verification } = await supabase
    .from("student_verifications")
    .select("student_id_number, department, decision, rejection_reason, submitted_at, reviewed_at")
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
      navItems={getStudentNavItems(session.profile.approval_status === "approved")}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Profile & Verification
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review your campus Student ID verification details and keep your display name current.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>
                Only editable personal details can be updated directly; Student ID and approval
                status are administrator-verified.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ProfileEditor
                initialFullName={session.profile.full_name}
                collegeEmail={session.profile.college_email}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Verification Record</CardTitle>
                <Badge variant={getStatusVariant(session.profile.approval_status)}>
                  {session.profile.approval_status.toUpperCase()}
                </Badge>
              </div>
              <CardDescription>
                Status of your campus Student ID verification in PostgreSQL.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <dl className="space-y-2.5">
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <dt className="text-muted-foreground">Student ID Number</dt>
                  <dd>
                    {verification?.student_id_number ? (
                      <MaskedStudentId studentIdNumber={verification.student_id_number} />
                    ) : (
                      <span className="font-mono font-medium text-foreground">Not recorded</span>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <dt className="text-muted-foreground">Department</dt>
                  <dd className="text-foreground">{verification?.department ?? "Not specified"}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <dt className="text-muted-foreground">Submitted</dt>
                  <dd suppressHydrationWarning className="text-foreground">
                    {verification?.submitted_at
                      ? new Date(verification.submitted_at).toLocaleString()
                      : "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Reviewed</dt>
                  <dd suppressHydrationWarning className="text-foreground">
                    {verification?.reviewed_at
                      ? new Date(verification.reviewed_at).toLocaleString()
                      : "Awaiting review"}
                  </dd>
                </div>
              </dl>

              {verification?.rejection_reason ? (
                <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                  <strong>Rejection reason:</strong> {verification.rejection_reason}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
