"use client";

import * as React from "react";
import { Clock, Layers, MapPin, Ticket, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StudentQueueView } from "@/services/queue.service";

function QueueCardStats({ queue }: { queue: StudentQueueView }): React.ReactElement {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div className="rounded-lg border border-border bg-surface-muted p-2.5">
        <dt className="text-xs text-muted-foreground">Currently Serving</dt>
        <dd className="mt-0.5 font-mono font-semibold text-foreground">
          {queue.currentTicketCode ?? "None"}
        </dd>
      </div>
      <div className="rounded-lg border border-border bg-surface-muted p-2.5">
        <dt className="flex items-center gap-1 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Total Waiting
        </dt>
        <dd className="mt-0.5 font-semibold text-foreground">
          {queue.totalWaiting !== null ? queue.totalWaiting : "Not available"}
        </dd>
      </div>
    </dl>
  );
}

function StudentQueueCard({
  queue,
  joining,
  onJoin,
}: {
  queue: StudentQueueView;
  joining: boolean;
  onJoin: (queue: StudentQueueView) => void;
}): React.ReactElement {
  return (
    <Card data-testid="student-queue-card" className="flex flex-col justify-between">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-lg">{queue.name}</CardTitle>
            <CardDescription className="mt-0.5 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {queue.officeName}
            </CardDescription>
          </div>
          <Badge variant="success">Active</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {queue.description ? (
          <p className="text-sm text-muted-foreground">{queue.description}</p>
        ) : null}

        <QueueCardStats queue={queue} />

        {queue.myActiveTicket ? (
          <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm">
            <span className="font-medium text-primary">
              Active Ticket: {queue.myActiveTicket.ticketCode}
            </span>
            <Badge variant="primary">{queue.myActiveTicket.status.toUpperCase()}</Badge>
          </div>
        ) : (
          <Button type="button" className="w-full" disabled={joining} onClick={() => onJoin(queue)}>
            <Ticket className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {joining ? "Issuing ticket..." : "Join Queue"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

interface StudentQueuesCatalogProps {
  queues: StudentQueueView[];
  refreshing: boolean;
  joiningQueueId: string | null;
  onJoinQueue: (queue: StudentQueueView) => void;
}

function QueueCatalogBody({
  queues,
  refreshing,
  joiningQueueId,
  onJoinQueue,
}: StudentQueuesCatalogProps): React.ReactElement {
  if (refreshing && queues.length === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
        <div className="h-44 animate-pulse rounded-lg border border-border bg-surface-muted" />
        <div className="h-44 animate-pulse rounded-lg border border-border bg-surface-muted" />
      </div>
    );
  }

  if (queues.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Clock className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">
            No active campus queues are open right now.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            This dashboard updates automatically when an administrator activates an office queue.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {queues.map((queue) => (
        <StudentQueueCard
          key={queue.id}
          queue={queue}
          joining={joiningQueueId === queue.id}
          onJoin={onJoinQueue}
        />
      ))}
    </div>
  );
}

/**
 * Displays active administrative campus queues with real serving codes and join buttons.
 */
export function StudentQueuesCatalog(props: StudentQueuesCatalogProps): React.ReactElement {
  return (
    <section aria-labelledby="available-queues-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="available-queues-heading"
          className="flex items-center gap-2 text-xl font-semibold text-foreground"
        >
          <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
          Available Campus Queues
        </h2>
        <span className="text-xs text-muted-foreground">
          {props.queues.length} open {props.queues.length === 1 ? "queue" : "queues"}
        </span>
      </div>

      <QueueCatalogBody {...props} />
    </section>
  );
}
