"use client";

import * as React from "react";
import { MapPin, Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TicketWithMetrics } from "@/services/ticket.service";
import type { TicketStatus } from "@/types";

const TWO_AHEAD_THRESHOLD = 2;

export const TICKET_STATUS_BADGE_MAP: Record<
  TicketStatus,
  { label: string; variant: "primary" | "success" | "warning" | "danger" | "outline" }
> = {
  called: { label: "CALLED — GO TO COUNTER", variant: "success" },
  waiting: { label: "WAITING", variant: "primary" },
  completed: { label: "COMPLETED", variant: "outline" },
  skipped: { label: "SKIPPED / NO-SHOW", variant: "danger" },
};

function TicketStageTracker({
  status,
  isTwoAheadOrLess,
}: {
  status: TicketStatus;
  isTwoAheadOrLess: boolean;
}): React.ReactElement {
  const twoAheadClass =
    status === "called" || isTwoAheadOrLess
      ? "bg-warning/20 text-foreground"
      : "bg-surface-muted text-muted-foreground";
  const calledClass =
    status === "called" ? "bg-success/20 text-success" : "bg-surface-muted text-muted-foreground";

  return (
    <div
      aria-label="Queue progress stages"
      className="grid grid-cols-3 gap-2 pt-1 text-center text-xs"
    >
      <div className="rounded-md bg-primary/15 px-2 py-1.5 font-medium text-primary">1. Joined</div>
      <div className={`rounded-md px-2 py-1.5 font-medium ${twoAheadClass}`}>2. Two Ahead</div>
      <div className={`rounded-md px-2 py-1.5 font-medium ${calledClass}`}>3. Called</div>
    </div>
  );
}

function TicketNumberBanner({
  ticketCode,
  queueIsActive,
}: {
  ticketCode: string;
  queueIsActive: boolean;
}): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface-muted p-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Your Ticket Number
        </p>
        <p className="font-mono text-3xl font-bold tracking-tight text-foreground">{ticketCode}</p>
      </div>
      <div className="text-right">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Queue Status
        </p>
        <Badge variant={queueIsActive ? "success" : "outline"} className="mt-1">
          {queueIsActive ? "Open" : "Paused / Closed"}
        </Badge>
      </div>
    </div>
  );
}

function TicketMetricsGrid({ ticket }: { ticket: TicketWithMetrics }): React.ReactElement {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      <div className="rounded-lg border border-border p-2.5">
        <dt className="text-xs text-muted-foreground">Students Ahead</dt>
        <dd className="mt-0.5 text-lg font-bold text-foreground">
          {ticket.status === "called" ? 0 : ticket.studentsAhead}
        </dd>
      </div>
      <div className="rounded-lg border border-border p-2.5">
        <dt className="text-xs text-muted-foreground">Total Waiting</dt>
        <dd className="mt-0.5 text-lg font-bold text-foreground">{ticket.totalWaiting}</dd>
      </div>
      <div className="rounded-lg border border-border p-2.5">
        <dt className="text-xs text-muted-foreground">Now Serving</dt>
        <dd className="mt-0.5 font-mono text-base font-bold text-foreground">
          {ticket.currentlyServingCode ?? "None"}
        </dd>
      </div>
      <div className="rounded-lg border border-border p-2.5">
        <dt className="text-xs text-muted-foreground">Est. Wait</dt>
        <dd className="mt-0.5 text-sm font-medium text-muted-foreground">Not available</dd>
      </div>
    </dl>
  );
}

function ActiveTicketCard({ ticket }: { ticket: TicketWithMetrics }): React.ReactElement {
  const statusBadge = TICKET_STATUS_BADGE_MAP[ticket.status];
  const isTwoAheadOrLess =
    ticket.status === "waiting" && ticket.studentsAhead <= TWO_AHEAD_THRESHOLD;
  let cardHighlight: string | undefined;
  if (ticket.status === "called") {
    cardHighlight = "border-success/60 shadow-sm";
  } else if (isTwoAheadOrLess) {
    cardHighlight = "border-warning/60 shadow-sm";
  }

  return (
    <Card className={cardHighlight}>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-xl">{ticket.queueName}</CardTitle>
            <CardDescription className="mt-0.5 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {ticket.officeName}
            </CardDescription>
          </div>
          <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <TicketNumberBanner ticketCode={ticket.ticketCode} queueIsActive={ticket.queueIsActive} />
        <TicketMetricsGrid ticket={ticket} />
        <TicketStageTracker status={ticket.status} isTwoAheadOrLess={isTwoAheadOrLess} />
      </CardContent>
    </Card>
  );
}

/**
 * Renders the approved student's live active tickets and progress metrics.
 */
export function StudentActiveTicketsSection({
  tickets,
}: {
  tickets: TicketWithMetrics[];
}): React.ReactElement {
  return (
    <section aria-labelledby="active-tickets-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="active-tickets-heading"
          className="flex items-center gap-2 text-xl font-semibold text-foreground"
        >
          <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
          My Active Queue Tickets
        </h2>
        <span className="text-xs text-muted-foreground">
          {tickets.length} active {tickets.length === 1 ? "ticket" : "tickets"}
        </span>
      </div>

      {tickets.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            You do not currently hold an active ticket. Choose an active campus queue below to join.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2" aria-live="polite">
          {tickets.map((ticket) => (
            <ActiveTicketCard key={ticket.ticketId} ticket={ticket} />
          ))}
        </div>
      )}
    </section>
  );
}
