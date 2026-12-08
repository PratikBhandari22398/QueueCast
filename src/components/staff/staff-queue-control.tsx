"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Megaphone,
  Radio,
  RefreshCw,
  SkipForward,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useStaffQueueRealtime } from "@/hooks/use-staff-queue-realtime";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";
import type { StaffQueueDetail } from "@/services/staff.service";
import type { TicketStatus } from "@/types";

interface StaffQueueControlProps {
  staffId: string;
  initialDetail: StaffQueueDetail;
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

export function StaffQueueControl({ staffId, initialDetail }: StaffQueueControlProps) {
  const router = useRouter();
  const [detail, setDetail] = React.useState<StaffQueueDetail>(initialDetail);
  const [refreshing, setRefreshing] = React.useState(false);
  const [processingAction, setProcessingAction] = React.useState<
    "call" | "complete" | "skip" | null
  >(null);
  const [confirmingSkip, setConfirmingSkip] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const queueId = detail.queue.id;

  const refreshDetail = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch(`/api/v1/staff/queues/${queueId}`);
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: StaffQueueDetail;
      };
      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to refresh queue state.");
        setRefreshing(false);
        return;
      }
      setDetail(payload.data);
      setRefreshing(false);
    } catch {
      setErrorMessage("Network error while refreshing queue details.");
      setRefreshing(false);
    }
  }, [queueId]);

  const connectionState = useStaffQueueRealtime(staffId, queueId, true, () => {
    void refreshDetail();
  });

  async function handleCallNext() {
    setProcessingAction("call");
    setConfirmingSkip(false);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/staff/queues/${queueId}/call-next`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to call next student.");
        setProcessingAction(null);
        await refreshDetail();
        return;
      }

      setStatusMessage(payload.message ?? "Next student called.");
      setProcessingAction(null);
      await refreshDetail();
      router.refresh();
    } catch {
      setErrorMessage("Network error while calling next student.");
      setProcessingAction(null);
    }
  }

  async function handleComplete(ticketId: string) {
    setProcessingAction("complete");
    setConfirmingSkip(false);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/staff/tickets/${ticketId}/complete`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to complete ticket.");
        setProcessingAction(null);
        await refreshDetail();
        return;
      }

      setStatusMessage(payload.message ?? "Ticket completed.");
      setProcessingAction(null);
      await refreshDetail();
      router.refresh();
    } catch {
      setErrorMessage("Network error while completing ticket.");
      setProcessingAction(null);
    }
  }

  async function handleConfirmSkip(ticketId: string) {
    setProcessingAction("skip");
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/staff/tickets/${ticketId}/skip`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to mark ticket as skipped.");
        setProcessingAction(null);
        setConfirmingSkip(false);
        await refreshDetail();
        return;
      }

      setConfirmingSkip(false);
      setStatusMessage(payload.message ?? "Ticket marked skipped / no-show.");
      setProcessingAction(null);
      await refreshDetail();
      router.refresh();
    } catch {
      setErrorMessage("Network error while marking ticket as skipped.");
      setProcessingAction(null);
    }
  }

  const connectionBadge = getConnectionBadge(connectionState);
  const { queue, currentlyCalledTicket, waitingTickets, recentActivity } = detail;
  const isBusy = processingAction !== null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/staff" className={getButtonClassName("outline", "sm")}>
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
          All Assigned Queues
        </Link>

        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
          <Badge variant={connectionBadge.variant}>{connectionBadge.label}</Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refreshDetail()}
            disabled={refreshing}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {queue.name}
            </h1>
            <Badge variant={queue.isActive ? "success" : "outline"}>
              {queue.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            {queue.officeName}
            {queue.description ? ` — ${queue.description}` : ""}
          </p>
        </div>

        <dl className="flex gap-4 text-sm">
          <div className="rounded-lg border border-border bg-surface px-3 py-2 text-center">
            <dt className="text-xs text-muted-foreground">Waiting</dt>
            <dd className="text-lg font-bold text-foreground">{queue.waitingCount}</dd>
          </div>
          <div className="rounded-lg border border-border bg-surface px-3 py-2 text-center">
            <dt className="text-xs text-muted-foreground">Completed</dt>
            <dd className="text-lg font-bold text-foreground">{queue.completedCount}</dd>
          </div>
          <div className="rounded-lg border border-border bg-surface px-3 py-2 text-center">
            <dt className="text-xs text-muted-foreground">Skipped</dt>
            <dd className="text-lg font-bold text-foreground">{queue.skippedCount}</dd>
          </div>
        </dl>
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

      {statusMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      <Card className={currentlyCalledTicket ? "border-primary/50 shadow-sm" : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            Counter Service Control
          </CardTitle>
          <CardDescription>
            Call the next waiting student in FIFO order, mark the current request complete, or
            record a no-show skip.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {currentlyCalledTicket ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface-muted p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Currently Serving
                  </p>
                  <p className="font-mono text-3xl font-bold text-foreground">
                    {currentlyCalledTicket.ticketCode}
                  </p>
                  <p className="mt-1 text-sm font-medium text-foreground">
                    Student: {currentlyCalledTicket.studentName}
                  </p>
                  {currentlyCalledTicket.calledAt ? (
                    <p className="text-xs text-muted-foreground">
                      Called at {new Date(currentlyCalledTicket.calledAt).toLocaleTimeString()}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={isBusy}
                    onClick={() => void handleComplete(currentlyCalledTicket.id)}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {processingAction === "complete" ? "Completing..." : "Mark Completed"}
                  </Button>

                  <Button
                    type="button"
                    variant="danger"
                    size="md"
                    disabled={isBusy}
                    onClick={() => setConfirmingSkip(true)}
                  >
                    <SkipForward className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Skip / No-Show
                  </Button>
                </div>
              </div>

              {confirmingSkip ? (
                <div
                  role="alertdialog"
                  aria-label="Confirm skip ticket"
                  className="space-y-3 rounded-lg border border-danger/40 bg-danger/10 p-4 text-sm"
                >
                  <p className="font-semibold text-danger">
                    Confirm Skip / No-Show for {currentlyCalledTicket.ticketCode} (
                    {currentlyCalledTicket.studentName})?
                  </p>
                  <p className="text-muted-foreground">
                    The student will be notified that their turn was missed, the counter will clear
                    for the next student, and the student must rejoin to receive a new ticket at the
                    end of the queue.
                  </p>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setConfirmingSkip(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleConfirmSkip(currentlyCalledTicket.id)}
                    >
                      {processingAction === "skip" ? "Skipping..." : "Confirm Skip / No-Show"}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-surface-muted p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-foreground">
                  No ticket is currently called at this counter.
                </p>
                <p className="text-xs text-muted-foreground">
                  {waitingTickets.length > 0
                    ? `${waitingTickets.length} waiting ${waitingTickets.length === 1 ? "student is" : "students are"} ready in FIFO order.`
                    : "The waiting list is currently empty."}
                </p>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={isBusy || waitingTickets.length === 0}
                onClick={() => void handleCallNext()}
              >
                <Megaphone className="mr-2 h-4 w-4" aria-hidden="true" />
                {processingAction === "call" ? "Calling Next..." : "Call Next Student"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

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
                      <time>{new Date(ticket.createdAt).toLocaleTimeString()}</time>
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
    </div>
  );
}
