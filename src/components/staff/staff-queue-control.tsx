"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MapPin, Radio, RefreshCw } from "lucide-react";
import { StaffServingCard } from "@/components/staff/staff-serving-card";
import { StaffWaitingAndActivity } from "@/components/staff/staff-waiting-and-activity";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { RealtimeBadge } from "@/components/ui/realtime-badge";
import { StatusAlert } from "@/components/ui/status-alert";
import { useStaffQueueRealtime } from "@/hooks/use-staff-queue-realtime";
import type { StaffQueueDetail } from "@/services/staff.service";

interface StaffQueueControlProps {
  staffId: string;
  initialDetail: StaffQueueDetail;
}

/**
 * Interactive Office Staff counter console for calling, completing, and skipping turns.
 */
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
  const refreshSeqRef = React.useRef(0);

  const queueId = detail.queue.id;

  const refreshDetail = React.useCallback(async () => {
    const requestId = ++refreshSeqRef.current;
    setRefreshing(true);
    try {
      const response = await fetch(`/api/v1/staff/queues/${queueId}`);
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: StaffQueueDetail;
      };
      if (requestId !== refreshSeqRef.current) {
        return;
      }
      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to refresh queue state.");
        setRefreshing(false);
        return;
      }
      setDetail(payload.data);
      setRefreshing(false);
    } catch {
      if (requestId === refreshSeqRef.current) {
        setErrorMessage("Network error while refreshing queue details.");
        setRefreshing(false);
      }
    }
  }, [queueId]);

  const connectionState = useStaffQueueRealtime(staffId, queueId, true, () => {
    void refreshDetail();
  });

  async function runTicketMutation(params: {
    action: "call" | "complete" | "skip";
    endpoint: string;
    defaultSuccessMessage: string;
    defaultErrorMessage: string;
    networkErrorMessage: string;
    preserveConfirmOnNetworkError?: boolean;
  }) {
    setProcessingAction(params.action);
    if (params.action !== "skip") {
      setConfirmingSkip(false);
    }
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(params.endpoint, { method: "POST" });
      const payload = (await response.json()) as { success: boolean; message?: string };

      await refreshDetail();

      if (!response.ok || !payload.success) {
        setConfirmingSkip(false);
        setErrorMessage(payload.message ?? params.defaultErrorMessage);
        setProcessingAction(null);
        return;
      }

      setConfirmingSkip(false);
      setStatusMessage(payload.message ?? params.defaultSuccessMessage);
      setProcessingAction(null);
      router.refresh();
    } catch {
      if (!params.preserveConfirmOnNetworkError) {
        setConfirmingSkip(false);
      }
      setErrorMessage(params.networkErrorMessage);
      setProcessingAction(null);
    }
  }

  const { queue, currentlyCalledTicket, waitingTickets, recentActivity } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/staff" className={getButtonClassName("outline", "sm")}>
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
          All Assigned Queues
        </Link>

        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
          <RealtimeBadge status={connectionState} />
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

      <StatusAlert variant="error" message={errorMessage} />
      <StatusAlert variant="success" message={statusMessage} />

      <StaffServingCard
        currentlyCalledTicket={currentlyCalledTicket}
        waitingCount={waitingTickets.length}
        processingAction={processingAction}
        confirmingSkip={confirmingSkip}
        onCallNext={() =>
          void runTicketMutation({
            action: "call",
            endpoint: `/api/v1/staff/queues/${queueId}/call-next`,
            defaultSuccessMessage: "Next student called.",
            defaultErrorMessage: "Unable to call next student.",
            networkErrorMessage: "Network error while calling next student.",
          })
        }
        onComplete={(ticketId) =>
          void runTicketMutation({
            action: "complete",
            endpoint: `/api/v1/staff/tickets/${ticketId}/complete`,
            defaultSuccessMessage: "Ticket completed.",
            defaultErrorMessage: "Unable to complete ticket.",
            networkErrorMessage: "Network error while completing ticket.",
          })
        }
        onSetConfirmingSkip={setConfirmingSkip}
        onConfirmSkip={(ticketId) =>
          void runTicketMutation({
            action: "skip",
            endpoint: `/api/v1/staff/tickets/${ticketId}/skip`,
            defaultSuccessMessage: "Ticket marked skipped / no-show.",
            defaultErrorMessage: "Unable to mark ticket as skipped.",
            networkErrorMessage: "Network error while marking ticket as skipped.",
            preserveConfirmOnNetworkError: true,
          })
        }
      />

      <StaffWaitingAndActivity waitingTickets={waitingTickets} recentActivity={recentActivity} />
    </div>
  );
}
