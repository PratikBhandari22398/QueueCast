"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StaffQueueDetail, StaffTicketItem } from "@/services/staff.service";
import type { TicketStatus } from "@/types";

function getTicketStatusVariant(
  status: TicketStatus
): "primary" | "success" | "outline" | "danger" {
  switch (status) {
    case "called":
      return "success";
    case "waiting":
      return "primary";
    case "completed":
      return "outline";
    case "skipped":
      return "danger";
  }
}

interface StaffWaitingAndActivityProps {
  waitingTickets: StaffTicketItem[];
  recentActivity: StaffQueueDetail["recentActivity"];
}

/**
 * Displays FIFO waiting line alongside recent counter ticket state transitions.
 */
export function StaffWaitingAndActivity({
  waitingTickets,
  recentActivity,
}: StaffWaitingAndActivityProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg">Waiting Line (FIFO Order)</CardTitle>
          <CardDescription>
            Ordered strictly by server sequence number. Only verified student display names are
            shown.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {waitingTickets.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface-muted p-6 text-center text-sm text-muted-foreground">
              <Clock className="mx-auto mb-2 h-5 w-5" aria-hidden="true" />
              No students are currently waiting in this queue.
            </div>
          ) : (
            <ol className="divide-y divide-border">
              {waitingTickets.map((ticket, index) => (
                <li
                  key={ticket.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      #{index + 1}
                    </span>
                    <div>
                      <p className="font-mono text-sm font-semibold text-foreground">
                        {ticket.ticketCode}
                      </p>
                      <p className="text-sm text-muted-foreground">{ticket.studentName}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="primary">WAITING</Badge>
                    <time suppressHydrationWarning>
                      {new Date(ticket.createdAt).toLocaleTimeString()}
                    </time>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
          <CardDescription>Latest ticket state changes in this queue.</CardDescription>
        </CardHeader>
        <CardContent>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No ticket activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {recentActivity.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="font-mono font-medium text-foreground">{item.ticketCode}</span>
                  <Badge variant={getTicketStatusVariant(item.status)}>
                    {item.status.toUpperCase()}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
