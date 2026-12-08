"use client";

import * as React from "react";
import { Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StudentTicketHistoryItem } from "@/services/ticket.service";

interface StudentSkippedRejoinCardProps {
  items: StudentTicketHistoryItem[];
  rejoiningTicketId: string | null;
  onRejoin: (item: StudentTicketHistoryItem) => void;
}

function SkippedTicketRow({
  skipped,
  rejoining,
  onRejoin,
}: {
  skipped: StudentTicketHistoryItem;
  rejoining: boolean;
  onRejoin: (item: StudentTicketHistoryItem) => void;
}): React.ReactElement {
  return (
    <div
      data-testid="skipped-ticket-row"
      className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-3.5 sm:flex-row sm:items-center"
    >
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-foreground">
            {skipped.ticketCode}
          </span>
          <Badge variant="danger">SKIPPED / NO-SHOW</Badge>
        </div>
        <p className="text-sm font-medium text-foreground">{skipped.queueName}</p>
        <p className="text-xs text-muted-foreground">{skipped.officeName}</p>
      </div>

      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={rejoining}
        onClick={() => onRejoin(skipped)}
      >
        <Ticket className="mr-1.5 h-4 w-4" aria-hidden="true" />
        {rejoining ? "Rejoining..." : "Rejoin Queue"}
      </Button>
    </div>
  );
}

/**
 * Displays missed-turn (`skipped`) tickets with end-of-line rejoin action controls.
 */
export function StudentSkippedRejoinCard({
  items,
  rejoiningTicketId,
  onRejoin,
}: StudentSkippedRejoinCardProps): React.ReactElement | null {
  if (items.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="skipped-rejoin-heading">
      <Card className="border-danger/40 bg-danger/5">
        <CardHeader>
          <CardTitle id="skipped-rejoin-heading" className="text-lg text-danger">
            Missed Turn — Ticket Marked Skipped / No-Show
          </CardTitle>
          <CardDescription>
            Your previous ticket was marked skipped because your turn was missed. Rejoining issues a
            brand-new ticket placed at the end of the active queue (prior positions are never
            restored).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((skipped) => (
            <SkippedTicketRow
              key={skipped.id}
              skipped={skipped}
              rejoining={rejoiningTicketId === skipped.id}
              onRejoin={onRejoin}
            />
          ))}
        </CardContent>
      </Card>
    </section>
  );
}
