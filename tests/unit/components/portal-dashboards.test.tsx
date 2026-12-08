import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const routerMocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: routerMocks.refresh,
    push: routerMocks.push,
    replace: vi.fn(),
  }),
  usePathname: () => "/student",
}));

vi.mock("@/hooks/use-student-queue-realtime", () => ({
  useStudentQueueRealtime: () => "subscribed" as const,
}));

vi.mock("@/hooks/use-staff-queue-realtime", () => ({
  useStaffQueueRealtime: () => "subscribed" as const,
}));

import { QueueManager } from "@/components/admin/queue-manager";
import { UserRoleManager } from "@/components/admin/user-role-manager";
import { VerificationManager } from "@/components/admin/verification-manager";
import { StaffOverviewDashboard } from "@/components/staff/staff-overview-dashboard";
import { StaffQueueControl } from "@/components/staff/staff-queue-control";
import { NotificationCenter } from "@/components/student/notification-center";
import { StudentQueueDashboard } from "@/components/student/student-queue-dashboard";
import { TicketHistoryView } from "@/components/student/ticket-history-view";

describe("Portal Dashboard characterization tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ success: true, data: {} }), { status: 200 }))
    );
  });

  it("renders StudentQueueDashboard active ticket, alerts, skipped rejoin card, and joinable queue", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ success: true, message: "Joined EXAM-011.", data: {} }), {
          status: 201,
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <StudentQueueDashboard
        studentId="stu-1"
        initialQueues={[
          {
            id: "q-1",
            name: "Examination Cell",
            officeName: "Admin Block A",
            description: "Degree certificates",
            ticketPrefix: "EXAM",
            isActive: true,
            currentTicketCode: "EXAM-008",
            totalWaiting: 3,
            myActiveTicket: null,
            updatedAt: "2026-12-08T10:00:00Z",
          },
        ]}
        initialActiveTickets={[
          {
            ticketId: "t-active",
            queueId: "q-2",
            queueName: "Scholarships Desk",
            officeName: "Room 204",
            ticketCode: "SCH-004",
            status: "waiting",
            sequenceNumber: 4,
            studentsAhead: 2,
            totalWaiting: 5,
            currentlyServingCode: "SCH-001",
            queueIsActive: true,
            estimatedWaitTime: null,
            createdAt: "2026-12-08T09:50:00Z",
            calledAt: null,
          },
        ]}
        initialRejoinableSkipped={[
          {
            id: "t-skip",
            queueId: "q-1",
            queueName: "Examination Cell",
            officeName: "Admin Block A",
            ticketCode: "EXAM-002",
            sequenceNumber: 2,
            status: "skipped",
            createdAt: "2026-12-08T08:00:00Z",
            calledAt: "2026-12-08T08:15:00Z",
            completedAt: null,
            skippedAt: "2026-12-08T08:20:00Z",
          },
        ]}
        initialRecentHistory={[]}
        initialNotifications={[
          {
            id: "n-1",
            ticketId: "t-active",
            queueId: "q-2",
            queueName: "Scholarships Desk",
            ticketCode: "SCH-004",
            type: "two_ahead",
            message: "2 students ahead of SCH-004.",
            isRead: false,
            createdAt: "2026-12-08T09:55:00Z",
          },
        ]}
        initialUnreadCount={1}
      />
    );

    expect(screen.getByText("SCH-004")).toBeInTheDocument();
    expect(screen.getByText("EXAM-002")).toBeInTheDocument();
    expect(screen.getByText(/2 students ahead of SCH-004/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Join Queue" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/v1/queues/q-1/tickets",
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  it("renders StaffOverviewDashboard and StaffQueueControl call-next / skip controls", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ success: true, message: "Next student called." }), {
          status: 200,
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <>
        <StaffOverviewDashboard
          staffId="stf-1"
          initialQueues={[
            {
              id: "q-1",
              name: "Examination Cell",
              officeName: "Admin Block A",
              description: null,
              ticketPrefix: "EXAM",
              isActive: true,
              currentTicketId: "t-1",
              currentTicketCode: "EXAM-001",
              waitingCount: 2,
              calledCount: 1,
              completedCount: 4,
              skippedCount: 1,
              updatedAt: "2026-12-08T10:00:00Z",
            },
          ]}
        />
        <StaffQueueControl
          staffId="stf-1"
          initialDetail={{
            queue: {
              id: "q-1",
              name: "Examination Cell",
              officeName: "Admin Block A",
              description: null,
              ticketPrefix: "EXAM",
              isActive: true,
              currentTicketId: null,
              currentTicketCode: null,
              waitingCount: 1,
              calledCount: 0,
              completedCount: 0,
              skippedCount: 0,
              updatedAt: "2026-12-08T10:00:00Z",
            },
            currentlyCalledTicket: null,
            waitingTickets: [
              {
                id: "t-wait-1",
                queueId: "q-1",
                ticketCode: "EXAM-005",
                sequenceNumber: 5,
                status: "waiting",
                studentName: "Aarav Verma",
                createdAt: "2026-12-08T10:00:00Z",
                calledAt: null,
              },
            ],
            recentActivity: [],
          }}
        />
      </>
    );

    expect(screen.getAllByText("Examination Cell").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("EXAM-005")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Call Next Student/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/v1/staff/queues/q-1/call-next",
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  it("renders Admin QueueManager, VerificationManager, UserRoleManager, NotificationCenter, and TicketHistoryView", () => {
    render(
      <>
        <QueueManager
          initialQueues={[
            {
              id: "q-1",
              name: "Fee Counter",
              officeName: "Finance Wing",
              description: "Tuition receipts",
              ticketPrefix: "FEE",
              isActive: true,
              currentTicketCode: null,
              waitingCount: 1,
              calledCount: 0,
              assignedStaff: [],
              createdAt: "2026-12-08T09:00:00Z",
              updatedAt: "2026-12-08T09:00:00Z",
            },
          ]}
          eligibleStaff={[
            { id: "stf-1", fullName: "Neha Kulkarni", collegeEmail: "neha@college.edu" },
          ]}
        />
        <VerificationManager
          initialItems={[
            {
              id: "ver-1",
              student_id: "stu-pending",
              student_id_number: "CS2026-2001",
              department: "Computer Science",
              decision: "pending",
              reviewed_by: null,
              rejection_reason: null,
              submitted_at: "2026-12-08T08:00:00Z",
              reviewed_at: null,
              student: {
                id: "stu-pending",
                full_name: "Priya Nair",
                college_email: "priya@college.edu",
                approval_status: "pending",
              },
            },
          ]}
          initialTotal={1}
        />
        <UserRoleManager
          currentAdminId="adm-1"
          initialItems={[
            {
              id: "stu-2",
              fullName: "Rohan Das",
              collegeEmail: "rohan@college.edu",
              role: "student",
              approvalStatus: "approved",
              createdAt: "2026-12-08T08:00:00Z",
            },
          ]}
          initialTotal={1}
        />
        <NotificationCenter
          studentId="stu-1"
          initialItems={[]}
          initialTotal={0}
          initialUnreadCount={0}
        />
        <TicketHistoryView initialItems={[]} initialTotal={0} />
      </>
    );

    expect(screen.getByText("Fee Counter")).toBeInTheDocument();
    expect(screen.getByText("Priya Nair")).toBeInTheDocument();
    expect(screen.getByText("Rohan Das")).toBeInTheDocument();
    expect(screen.getByText(/Notification Center/i)).toBeInTheDocument();
    expect(screen.getByText(/Ticket History/i)).toBeInTheDocument();
  });
});
