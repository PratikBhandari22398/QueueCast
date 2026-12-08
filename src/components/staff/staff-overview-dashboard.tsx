"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  MapPin,
  Radio,
  RefreshCw,
  SkipForward,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useStaffQueueRealtime } from "@/hooks/use-staff-queue-realtime";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";
import type { StaffQueueSummary } from "@/services/staff.service";

interface StaffOverviewDashboardProps {
  staffId: string;
  initialQueues: StaffQueueSummary[];
}

function getConnectionBadge(state: RealtimeConnectionState): {
  label: string;
  variant: "success" | "warning" | "danger" | "outline";
} {
  switch (state) {
    case "subscribed":
      return { label: "Live Sync Active", variant: "success" };
    case "connecting":
      return { label: "Connecting Live...", variant: "outline" };
    case "reconnecting":
      return { label: "Reconnecting...", variant: "warning" };
    case "error":
      return { label: "Live Sync Offline", variant: "danger" };
  }
}

export function StaffOverviewDashboard({ staffId, initialQueues }: StaffOverviewDashboardProps) {
  const [queues, setQueues] = React.useState<StaffQueueSummary[]>(initialQueues);
  const [refreshing, setRefreshing] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const refreshQueues = React.useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/v1/staff/queues");
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { queues: StaffQueueSummary[] };
      };
      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to load assigned queues.");
        setRefreshing(false);
        return;
      }
      setQueues(payload.data.queues);
      setRefreshing(false);
    } catch {
      setErrorMessage("Network error while refreshing assigned queues.");
      setRefreshing(false);
    }
  }, []);

  const connectionState = useStaffQueueRealtime(staffId, undefined, true, () => {
    void refreshQueues();
  });

  const connectionBadge = getConnectionBadge(connectionState);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">Counter Telemetry</span>
          <Badge variant={connectionBadge.variant}>{connectionBadge.label}</Badge>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refreshQueues()}
          disabled={refreshing}
        >
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {refreshing ? "Refreshing..." : "Refresh Queues"}
        </Button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {queues.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Briefcase className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">
              You currently have no queues assigned.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              An administrator must assign your Office Staff account to a campus queue before you
              can call or process tickets.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {queues.map((queue) => (
            <Card
              key={queue.id}
              data-testid="staff-queue-card"
              className="flex flex-col justify-between"
            >
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-xl">{queue.name}</CardTitle>
                    <CardDescription className="mt-0.5 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {queue.officeName}
                    </CardDescription>
                  </div>
                  <Badge variant={queue.isActive ? "success" : "outline"}>
                    {queue.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="rounded-lg border border-border bg-surface-muted p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Currently Serving Ticket
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-bold text-foreground">
                    {queue.currentTicketCode ?? "None"}
                  </p>
                </div>

                <dl className="grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="rounded-lg border border-border p-2.5">
                    <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Waiting
                    </dt>
                    <dd className="mt-0.5 text-lg font-bold text-foreground">
                      {queue.waitingCount}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      Completed
                    </dt>
                    <dd className="mt-0.5 text-lg font-bold text-foreground">
                      {queue.completedCount}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                      <SkipForward className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                      Skipped
                    </dt>
                    <dd className="mt-0.5 text-lg font-bold text-foreground">
                      {queue.skippedCount}
                    </dd>
                  </div>
                </dl>

                <Link
                  href={`/staff/queues/${queue.id}`}
                  className={getButtonClassName("primary", "md", "w-full")}
                >
                  Manage Queue Counter
                  <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
