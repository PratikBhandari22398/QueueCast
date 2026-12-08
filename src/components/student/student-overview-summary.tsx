"use client";

import * as React from "react";
import { BellRing, Layers, RotateCcw, Ticket } from "lucide-react";
import type { StudentQueueView } from "@/services/queue.service";
import type { StudentTicketHistoryItem, TicketWithMetrics } from "@/services/ticket.service";

interface StudentOverviewSummaryProps {
  queues: StudentQueueView[];
  activeTickets: TicketWithMetrics[];
  rejoinableSkipped: StudentTicketHistoryItem[];
  unreadCount: number;
}

const TWO_AHEAD_ALERT_LIMIT = 2;

function getStudentGuidanceHint(
  activeTickets: TicketWithMetrics[],
  rejoinableSkipped: StudentTicketHistoryItem[],
  openQueueCount: number
): string {
  const urgentTicket = activeTickets.find(
    (t) =>
      t.status === "called" || (t.status === "waiting" && t.studentsAhead <= TWO_AHEAD_ALERT_LIMIT)
  );
  if (urgentTicket) {
    return urgentTicket.status === "called"
      ? `Your turn is called for ${urgentTicket.ticketCode} — proceed to ${urgentTicket.officeName}.`
      : `Almost your turn for ${urgentTicket.ticketCode} (${urgentTicket.studentsAhead} ahead) — walk toward ${urgentTicket.officeName}.`;
  }
  if (rejoinableSkipped.length > 0) {
    return "You have a missed turn below — use Rejoin Queue to claim a new end-of-line ticket.";
  }
  if (activeTickets.length > 0) {
    return "Stay anywhere on campus; QueueCast notifies you automatically when two turns remain ahead.";
  }
  return openQueueCount > 0
    ? "Choose an active campus queue below and press Join Queue to take a live digital ticket."
    : "No office queues are active right now. Check back shortly when Admin unlocks intake.";
}

function SummaryMetricTile({
  icon,
  label,
  value,
  toneClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  toneClass: string;
}): React.ReactElement {
  return (
    <div className={`rounded-xl border border-border p-3 ${toneClass}`}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1 font-mono text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}

/**
 * Lightweight 4-tile summary bar + plain-English next step hint for Student Portal clarity.
 */
export function StudentOverviewSummary({
  queues,
  activeTickets,
  rejoinableSkipped,
  unreadCount,
}: StudentOverviewSummaryProps): React.ReactElement {
  const hint = getStudentGuidanceHint(activeTickets, rejoinableSkipped, queues.length);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryMetricTile
          icon={<Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
          label="Open Desks"
          value={queues.length}
          toneClass="bg-surface"
        />
        <SummaryMetricTile
          icon={<Ticket className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
          label="Active Tickets"
          value={activeTickets.length}
          toneClass="bg-surface"
        />
        <SummaryMetricTile
          icon={<BellRing className="h-3.5 w-3.5 text-warning" aria-hidden="true" />}
          label="Unread Alerts"
          value={unreadCount}
          toneClass={unreadCount > 0 ? "bg-warning/10" : "bg-surface"}
        />
        <SummaryMetricTile
          icon={<RotateCcw className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
          label="Missed Turns"
          value={rejoinableSkipped.length}
          toneClass={rejoinableSkipped.length > 0 ? "bg-danger/10" : "bg-surface"}
        />
      </div>

      <p className="rounded-lg border border-border bg-lavender/40 px-3.5 py-2 text-xs font-medium text-foreground">
        <strong className="font-semibold">What to do next:</strong> {hint}
      </p>
    </div>
  );
}
