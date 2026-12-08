import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LiveCampusQueuesSection } from "@/components/marketing/live-campus-queues";
import { StudentOverviewSummary } from "@/components/student/student-overview-summary";

describe("Public LiveCampusQueuesSection & StudentOverviewSummary", () => {
  it("renders anonymized live queue cards and office counts when configured", () => {
    render(
      <LiveCampusQueuesSection
        isAuthenticated={false}
        board={{
          configured: true,
          activeCount: 1,
          pausedCount: 1,
          totalWaiting: 3,
          queues: [
            {
              id: "q-bon",
              name: "Bonafide Certificate Desk",
              officeName: "Student Affairs Block A, Room 104",
              description: "Issues signed bonafide certificates.",
              ticketPrefix: "BON",
              isActive: true,
              currentTicketCode: "BON-002",
              waitingCount: 3,
            },
            {
              id: "q-adm",
              name: "Admission Form Submission",
              officeName: "Admissions Block B",
              description: "Paused admission intake desk.",
              ticketPrefix: "ADM",
              isActive: false,
              currentTicketCode: null,
              waitingCount: 0,
            },
          ],
        }}
      />
    );

    expect(screen.getByText("Bonafide Certificate Desk")).toBeInTheDocument();
    expect(screen.getByText("BON-002")).toBeInTheDocument();
    expect(screen.getByText("3 waiting")).toBeInTheDocument();
    expect(screen.getByText("Issues signed bonafide certificates.")).toBeInTheDocument();
    expect(screen.getByText("Admission Form Submission")).toBeInTheDocument();
    expect(screen.getByText("1 Open Desks")).toBeInTheDocument();
    expect(screen.getByText("1 Paused by Admin")).toBeInTheDocument();
  });

  it("renders an honest setup message without fake counts when unconfigured", () => {
    render(
      <LiveCampusQueuesSection
        isAuthenticated={false}
        board={{
          configured: false,
          activeCount: 0,
          pausedCount: 0,
          totalWaiting: 0,
          queues: [],
        }}
      />
    );

    expect(
      screen.getByText(/Live campus queue counts require a server Supabase service key/i)
    ).toBeInTheDocument();
  });

  it("highlights the two-ahead action hint inside StudentOverviewSummary", () => {
    render(
      <StudentOverviewSummary
        queues={[
          {
            id: "q-bon",
            name: "Bonafide Certificate Desk",
            officeName: "Block A-104",
            description: "Bonafide counter",
            ticketPrefix: "BON",
            isActive: true,
            currentTicketCode: "BON-002",
            totalWaiting: 3,
            myActiveTicket: null,
            updatedAt: "2026-12-08T10:00:00Z",
          },
        ]}
        activeTickets={[
          {
            ticketId: "t-bon-5",
            queueId: "q-bon",
            queueName: "Bonafide Certificate Desk",
            officeName: "Block A-104",
            ticketCode: "BON-005",
            status: "waiting",
            sequenceNumber: 5,
            studentsAhead: 2,
            totalWaiting: 3,
            currentlyServingCode: "BON-002",
            queueIsActive: true,
            estimatedWaitTime: null,
            createdAt: "2026-12-08T10:00:00Z",
            calledAt: null,
          },
        ]}
        rejoinableSkipped={[]}
        unreadCount={2}
      />
    );

    expect(screen.getByText("Open Desks")).toBeInTheDocument();
    expect(screen.getByText(/Almost your turn for BON-005 \(2 ahead\)/i)).toBeInTheDocument();
  });
});
