"use client";

import * as React from "react";
import { Radio, RefreshCw } from "lucide-react";
import { StudentActiveTicketsSection } from "@/components/student/student-active-tickets-section";
import { StudentNotificationsPreview } from "@/components/student/student-notifications-preview";
import { StudentOverviewSummary } from "@/components/student/student-overview-summary";
import { StudentQueuesCatalog } from "@/components/student/student-queues-catalog";
import { StudentRecentActivity } from "@/components/student/student-recent-activity";
import { StudentSkippedRejoinCard } from "@/components/student/student-skipped-rejoin-card";
import { Button } from "@/components/ui/button";
import { RealtimeBadge } from "@/components/ui/realtime-badge";
import { StatusAlert } from "@/components/ui/status-alert";
import {
  useStudentDashboard,
  type StudentDashboardInitialData,
} from "@/hooks/use-student-dashboard";

/**
 * Approved Student queue portal coordinating real-time position updates, alerts, and joining.
 */
export function StudentQueueDashboard(props: StudentDashboardInitialData): React.ReactElement {
  const state = useStudentDashboard(props);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">Queue Telemetry</span>
          <RealtimeBadge status={state.connectionState} />
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void state.refreshSnapshot()}
          disabled={state.refreshing}
        >
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${state.refreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {state.refreshing ? "Refreshing..." : "Refresh Snapshot"}
        </Button>
      </div>

      <StatusAlert variant="error" message={state.errorMessage} />
      <StatusAlert variant="success" message={state.statusMessage} />

      <StudentOverviewSummary
        queues={state.queues}
        activeTickets={state.activeTickets}
        rejoinableSkipped={state.rejoinableSkipped}
        unreadCount={state.unreadCount}
      />

      <StudentSkippedRejoinCard
        items={state.rejoinableSkipped}
        rejoiningTicketId={state.rejoiningTicketId}
        onRejoin={(item) => void state.handleRejoinSkipped(item)}
      />

      <StudentNotificationsPreview
        notifications={state.notifications}
        unreadCount={state.unreadCount}
        markingNotificationId={state.markingNotificationId}
        onMarkRead={(id) => void state.handleMarkNotificationRead(id)}
      />

      <StudentActiveTicketsSection tickets={state.activeTickets} />

      <StudentQueuesCatalog
        queues={state.queues}
        refreshing={state.refreshing}
        joiningQueueId={state.joiningQueueId}
        onJoinQueue={(queue) => void state.handleJoinQueue(queue)}
      />

      <StudentRecentActivity items={state.recentHistory} />
    </div>
  );
}
