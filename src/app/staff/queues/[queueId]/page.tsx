import * as React from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV_ITEMS } from "@/components/staff/staff-nav";
import { StaffQueueControl } from "@/components/staff/staff-queue-control";
import { requirePageRole } from "@/lib/auth/page-guard";
import { AppError } from "@/lib/errors/app-error";
import { uuidParamSchema } from "@/lib/validation/auth";
import { getStaffQueueDetail } from "@/services/staff.service";

export const metadata: Metadata = {
  title: "Staff Queue Control",
  description: "Call next student, mark complete, and manage assigned QueueCast counters.",
  robots: { index: false, follow: false },
};

const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

export default async function StaffQueueDetailPage({
  params,
}: {
  params: Promise<{ queueId: string }>;
}): Promise<React.ReactElement> {
  const { queueId } = await params;
  const parsedId = uuidParamSchema.safeParse(queueId);
  if (!parsedId.success) {
    notFound();
  }

  const session = await requirePageRole(["staff"], `/staff/queues/${parsedId.data}`);

  let detail;
  try {
    detail = await getStaffQueueDetail(session.profile.id, parsedId.data);
  } catch (error) {
    if (error instanceof AppError) {
      if (error.statusCode === HTTP_FORBIDDEN) {
        redirect("/unauthorized");
      }
      if (error.statusCode === HTTP_NOT_FOUND) {
        notFound();
      }
    }
    throw error;
  }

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
      <StaffQueueControl staffId={session.profile.id} initialDetail={detail} />
    </DashboardShell>
  );
}
