"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { TICKET_STATUS_BADGE_MAP } from "@/components/student/student-active-tickets-section";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StudentTicketHistoryItem } from "@/services/ticket.service";

function RecentActivityRow({ item }: { item: StudentTicketHistoryItem }): React.ReactElement {
  const statusBadge = TICKET_STATUS_BADGE_MAP[item.status];
  return (
    <li className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono font-semibold text-foreground">{item.ticketCode}</span>
        <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        <span className="text-foreground">{item.queueName}</span>
        <span className="text-xs text-muted-foreground">({item.officeName})</span>
      </div>
      <time suppressHydrationWarning className="text-xs text-muted-foreground">
        {new Date(item.createdAt).toLocaleString()}
      </time>
    </li>
  );
}

/**
 * Displays the student's recent historical ticket outcomes with a link to full history.
 */
export function StudentRecentActivity({
  items,
}: {
  items: StudentTicketHistoryItem[];
}): React.ReactElement {
  return (
    <section aria-labelledby="recent-activity-heading">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle id="recent-activity-heading" className="flex items-center gap-2 text-lg">
                <History className="h-5 w-5 text-primary" aria-hidden="true" />
                Recent Ticket Activity
              </CardTitle>
              <CardDescription>
                Your latest completed, skipped, and active ticket records from PostgreSQL.
              </CardDescription>
            </div>
            <Link href="/student/history" className={getButtonClassName("outline", "sm")}>
              View Full History
              <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="rounded-lg border border-border bg-surface-muted p-4 text-sm text-muted-foreground">
              No recent ticket activity yet. Once you join a queue, your ticket outcomes appear
              here.
            </p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {items.map((item) => (
                <RecentActivityRow key={item.id} item={item} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
