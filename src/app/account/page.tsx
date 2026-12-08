import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, UserCheck } from "lucide-react";
import { ADMIN_NAV_ITEMS } from "@/components/admin/admin-nav";
import { DashboardShell, type DashboardNavItem } from "@/components/layout/dashboard-shell";
import { STAFF_NAV_ITEMS } from "@/components/staff/staff-nav";
import { MaskedStudentId } from "@/components/student/masked-student-id";
import { ProfileEditor } from "@/components/student/profile-editor";
import { getStudentNavItems } from "@/components/student/student-nav";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDashboardPathForRole } from "@/lib/auth/guards";
import { requirePageRole } from "@/lib/auth/page-guard";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import type { ApprovalStatus, ProfileRow, UserRole } from "@/types";

export const metadata: Metadata = {
  title: "My Account",
  description: "View your QueueCast account details, active role permissions, and portal shortcut.",
  robots: { index: false, follow: false },
};

const ROLE_META: Record<UserRole, { label: string; summary: string; workspaceLabel: string }> = {
  student: {
    label: "Student",
    summary: "Join approved campus queues, track live turns, and manage missed-turn rejoins.",
    workspaceLabel: "Open Student Queue Dashboard",
  },
  staff: {
    label: "Office Staff",
    summary: "Operate assigned office counters: call next turns atomically, complete, or skip.",
    workspaceLabel: "Open Office Staff Workspace",
  },
  admin: {
    label: "Administrator",
    summary: "Verify student IDs, open or lock campus queues, and assign Office Staff.",
    workspaceLabel: "Open Administrator Console",
  },
};

function getNavForSession(profile: ProfileRow): DashboardNavItem[] {
  if (profile.role === "admin") {
    return ADMIN_NAV_ITEMS;
  }
  if (profile.role === "staff") {
    return STAFF_NAV_ITEMS;
  }
  return getStudentNavItems(profile.approval_status === "approved");
}

function getStatusBadgeVariant(status: ApprovalStatus): "success" | "warning" | "danger" {
  if (status === "approved") {
    return "success";
  }
  return status === "rejected" ? "danger" : "warning";
}

function AccountFieldGrid({ profile }: { profile: ProfileRow }): React.ReactElement {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div className="rounded-lg border border-border bg-surface-muted p-3">
        <dt className="text-xs text-muted-foreground">Full Name</dt>
        <dd className="mt-0.5 font-semibold text-foreground">{profile.full_name}</dd>
      </div>
      <div className="rounded-lg border border-border bg-surface-muted p-3">
        <dt className="flex items-center gap-1 text-xs text-muted-foreground">
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          College Email
        </dt>
        <dd className="mt-0.5 font-medium text-foreground">{profile.college_email}</dd>
      </div>
    </dl>
  );
}

function AccountIdentityCard({ profile }: { profile: ProfileRow }): React.ReactElement {
  const roleInfo = ROLE_META[profile.role];
  const workspaceHref = getDashboardPathForRole(profile.role);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-xl">
            <UserCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            Account Summary
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              {roleInfo.label}
            </Badge>
            <Badge variant={getStatusBadgeVariant(profile.approval_status)}>
              {profile.approval_status.toUpperCase()}
            </Badge>
          </div>
        </div>
        <CardDescription>{roleInfo.summary}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <AccountFieldGrid profile={profile} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            Session verified with server-side RBAC
          </span>
          <Link href={workspaceHref} className={getButtonClassName("primary", "sm")}>
            <span>{roleInfo.workspaceLabel}</span>
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function StudentAccountSection({
  profile,
  studentIdNumber,
  department,
}: {
  profile: ProfileRow;
  studentIdNumber: string | null;
  department: string | null;
}): React.ReactElement {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Display Name Settings</CardTitle>
          <CardDescription>Update how your name appears on staff service counters.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileEditor initialFullName={profile.full_name} collegeEmail={profile.college_email} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Student ID Verification</CardTitle>
          <CardDescription>
            Your registrar verification record governing access to active campus queues.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-muted-foreground">Student ID</span>
            {studentIdNumber ? (
              <MaskedStudentId studentIdNumber={studentIdNumber} />
            ) : (
              <span className="font-mono font-medium text-foreground">Not recorded</span>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Department</span>
            <span className="font-medium text-foreground">{department ?? "Not specified"}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Shared lightweight account page accessible to authenticated Student, Staff, and Admin users.
 */
export default async function AccountPage(): Promise<React.ReactElement> {
  const session = await requirePageRole(["student", "staff", "admin"], "/account");
  let studentIdNumber: string | null = null;
  let department: string | null = null;

  if (session.profile.role === "student") {
    const supabase = await createSupabaseServerClient();
    const { data: verification } = await supabase
      .from("student_verifications")
      .select("student_id_number, department")
      .eq("student_id", session.profile.id)
      .maybeSingle();
    studentIdNumber = verification?.student_id_number ?? null;
    department = verification?.department ?? null;
  }

  return (
    <DashboardShell
      user={{
        fullName: session.profile.full_name,
        collegeEmail: session.profile.college_email,
        role: session.profile.role,
        approvalStatus: session.profile.approval_status,
      }}
      navItems={getNavForSession(session.profile)}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            My Account
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect your active QueueCast identity, verification status, and role workspace.
          </p>
        </div>

        <AccountIdentityCard profile={session.profile} />

        {session.profile.role === "student" ? (
          <StudentAccountSection
            profile={session.profile}
            studentIdNumber={studentIdNumber}
            department={department}
          />
        ) : null}
      </div>
    </DashboardShell>
  );
}
