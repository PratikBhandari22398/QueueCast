"use client";

import * as React from "react";
import Link from "next/link";
import {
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
import { RealtimeBadge } from "@/components/ui/realtime-badge";
import { StatusAlert } from "@/components/ui/status-alert";
import { useStaffQueueRealtime } from "@/hooks/use-staff-queue-realtime";
import type { StaffQueueSummary } from "@/services/staff.service";

interface StaffOverviewDashboardProps {
  staffId: string;
  initialQueues: StaffQueueSummary[];
}

async function fetchAssignedStaffQueues(): Promise<{
  queues: StaffQueueSummary[] | null;
  error: string | null;
}> {
  try {
    const response = await fetch("/api/v1/staff/queues");
    const payload = (await response.json()) as {
      success: boolean;
      message?: string;
      data?: { queues: StaffQueueSummary[] };
    };
    if (!response.ok || !payload.success || !payload.data) {
      return { queues: null, error: payload.message ?? "Unable to load assigned queues." };
    }
    return { queues: payload.data.queues, error: null };
  } catch {
    return { queues: null, error: "Network error while refreshing assigned queues." };
  }
}

function StaffQueueStatsGrid({ queue }: { queue: StaffQueueSummary }): React.ReactElement {
  return (
    <dl className="grid grid-cols-3 gap-2 text-center text-sm">
      <div className="rounded-lg border border-border p-2.5">
        <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Waiting
        </dt>
        <dd className="mt-0.5 text-lg font-bold text-foreground">{queue.waitingCount}</dd>
      </div>
      <div className="rounded-lg border border-border p-2.5">
        <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          Completed
        </dt>
        <dd className="mt-0.5 text-lg font-bold text-foreground">{queue.completedCount}</dd>
      </div>
      <div className="rounded-lg border border-border p-2.5">
        <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <SkipForward className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
          Skipped
        </dt>
        <dd className="mt-0.5 text-lg font-bold text-foreground">{queue.skippedCount}</dd>
      </div>
    </dl>
  );
}

function StaffQueueCard({ queue }: { queue: StaffQueueSummary }): React.ReactElement {
  return (
    <Card data-testid="staff-queue-card" className="flex flex-col justify-between">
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

        <StaffQueueStatsGrid queue={queue} />

        <Link
          href={`/staff/queues/${queue.id}`}
          className={getButtonClassName("primary", "md", "w-full")}
        >
          Manage Queue Counter
          <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}

function CounterTelemetryBar({
  connectionState,
  refreshing,
  onRefresh,
}: {
  connectionState: ReturnType<typeof useStaffQueueRealtime>;
  refreshing: boolean;
  onRefresh: () => void;
}): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="flex items-center gap-2.5">
        <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="text-sm font-medium text-foreground">Counter Telemetry</span>
        <RealtimeBadge status={connectionState} />
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}>
        <RefreshCw
          className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        {refreshing ? "Refreshing..." : "Refresh Queues"}
      </Button>
    </div>
  );
}

function EmptyAssignedQueuesCard(): React.ReactElement {
  return (
    <Card>
      <CardContent className="p-8 text-center">
        <Briefcase className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">
          You currently have no queues assigned.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          An administrator must assign your Office Staff account to a campus queue before you can
          call or process tickets.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * Office Staff landing dashboard listing only queues explicitly assigned to the staff user.
 */
export function StaffOverviewDashboard({
  staffId,
  initialQueues,
}: StaffOverviewDashboardProps): React.ReactElement {
  const [queues, setQueues] = React.useState<StaffQueueSummary[]>(initialQueues);
  const [refreshing, setRefreshing] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const refreshQueues = React.useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);
    const res = await fetchAssignedStaffQueues();
    setRefreshing(false);
    if (res.queues) {
      setQueues(res.queues);
      return;
    }
    setErrorMessage(res.error);
  }, []);

  const connectionState = useStaffQueueRealtime(staffId, undefined, true, () => {
    void refreshQueues();
  });

  return (
    <div className="space-y-6">
      <CounterTelemetryBar
        connectionState={connectionState}
        refreshing={refreshing}
        onRefresh={() => void refreshQueues()}
      />
      <StatusAlert variant="error" message={errorMessage} />
      {queues.length === 0 ? (
        <EmptyAssignedQueuesCard />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {queues.map((queue) => (
            <StaffQueueCard key={queue.id} queue={queue} />
          ))}
        </div>
      )}
    </div>
  );
}
