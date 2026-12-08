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
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";

interface StaffQueueControlProps {
  staffId: string;
  initialDetail: StaffQueueDetail;
}

interface StaffTicketMutationParams {
  action: "call" | "complete" | "skip";
  endpoint: string;
  defaultSuccessMessage: string;
  defaultErrorMessage: string;
  networkErrorMessage: string;
  preserveConfirmOnNetworkError?: boolean;
}

async function fetchStaffQueueDetailRequest(queueId: string): Promise<{
  detail: StaffQueueDetail | null;
  error: string | null;
}> {
  try {
    const response = await fetch(`/api/v1/staff/queues/${queueId}`);
    const payload = (await response.json()) as {
      success: boolean;
      message?: string;
      data?: StaffQueueDetail;
    };
    if (!response.ok || !payload.success || !payload.data) {
      return { detail: null, error: payload.message ?? "Unable to refresh queue state." };
    }
    return { detail: payload.data, error: null };
  } catch {
    return { detail: null, error: "Network error while refreshing queue details." };
  }
}

async function postStaffTicketMutationRequest(
  endpoint: string,
  defaultError: string,
  networkError: string
): Promise<{ message?: string; error: string | null; networkFailed: boolean }> {
  try {
    const response = await fetch(endpoint, { method: "POST" });
    const payload = (await response.json()) as { success: boolean; message?: string };
    if (!response.ok || !payload.success) {
      return { error: payload.message ?? defaultError, networkFailed: false };
    }
    return payload.message
      ? { message: payload.message, error: null, networkFailed: false }
      : { error: null, networkFailed: false };
  } catch {
    return { error: networkError, networkFailed: true };
  }
}

function StaffControlToolbar({
  connectionState,
  refreshing,
  onRefresh,
}: {
  connectionState: RealtimeConnectionState;
  refreshing: boolean;
  onRefresh: () => void;
}): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/staff" className={getButtonClassName("outline", "sm")}>
        <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
        All Assigned Queues
      </Link>
      <div className="flex items-center gap-2">
        <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
        <RealtimeBadge status={connectionState} />
        <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>
    </div>
  );
}

function StaffQueueSummaryBanner({
  queue,
}: {
  queue: StaffQueueDetail["queue"];
}): React.ReactElement {
  return (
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
  );
}

interface TicketActionContext {
  setProcessingAction: (action: "call" | "complete" | "skip" | null) => void;
  setConfirmingSkip: (open: boolean) => void;
  setErrorMessage: (msg: string | null) => void;
  setStatusMessage: (msg: string | null) => void;
  refreshDetail: () => Promise<void>;
  refreshRouter: () => void;
}

async function executeStaffTicketMutation(
  ctx: TicketActionContext,
  params: StaffTicketMutationParams
): Promise<void> {
  ctx.setProcessingAction(params.action);
  if (params.action !== "skip") {
    ctx.setConfirmingSkip(false);
  }
  ctx.setErrorMessage(null);
  ctx.setStatusMessage(null);
  const res = await postStaffTicketMutationRequest(
    params.endpoint,
    params.defaultErrorMessage,
    params.networkErrorMessage
  );
  if (!res.networkFailed) {
    await ctx.refreshDetail();
  }
  ctx.setProcessingAction(null);
  if (!res.networkFailed || !params.preserveConfirmOnNetworkError) {
    ctx.setConfirmingSkip(false);
  }
  if (res.error) {
    ctx.setErrorMessage(res.error);
    return;
  }
  ctx.setStatusMessage(res.message ?? params.defaultSuccessMessage);
  ctx.refreshRouter();
}

function useStaffDetailSync(
  staffId: string,
  queueId: string,
  setDetail: React.Dispatch<React.SetStateAction<StaffQueueDetail>>,
  setErrorMessage: (msg: string | null) => void
) {
  const [refreshing, setRefreshing] = React.useState(false);
  const refreshSeqRef = React.useRef(0);

  const refreshDetail = React.useCallback(async () => {
    const requestId = ++refreshSeqRef.current;
    setRefreshing(true);
    const res = await fetchStaffQueueDetailRequest(queueId);
    if (requestId !== refreshSeqRef.current) {
      return;
    }
    setRefreshing(false);
    if (res.detail) {
      setDetail(res.detail);
      return;
    }
    setErrorMessage(res.error);
  }, [queueId, setDetail, setErrorMessage]);

  const connectionState = useStaffQueueRealtime(staffId, queueId, true, () => {
    void refreshDetail();
  });

  return { refreshing, refreshDetail, connectionState };
}

function createStaffTicketCallbacks(ctx: TicketActionContext, queueId: string) {
  return {
    onCallNext: () =>
      void executeStaffTicketMutation(ctx, {
        action: "call",
        endpoint: `/api/v1/staff/queues/${queueId}/call-next`,
        defaultSuccessMessage: "Next student called.",
        defaultErrorMessage: "Unable to call next student.",
        networkErrorMessage: "Network error while calling next student.",
      }),
    onComplete: (ticketId: string) =>
      void executeStaffTicketMutation(ctx, {
        action: "complete",
        endpoint: `/api/v1/staff/tickets/${ticketId}/complete`,
        defaultSuccessMessage: "Ticket completed.",
        defaultErrorMessage: "Unable to complete ticket.",
        networkErrorMessage: "Network error while completing ticket.",
      }),
    onConfirmSkip: (ticketId: string) =>
      void executeStaffTicketMutation(ctx, {
        action: "skip",
        endpoint: `/api/v1/staff/tickets/${ticketId}/skip`,
        defaultSuccessMessage: "Ticket marked skipped / no-show.",
        defaultErrorMessage: "Unable to mark ticket as skipped.",
        networkErrorMessage: "Network error while marking ticket as skipped.",
        preserveConfirmOnNetworkError: true,
      }),
  };
}

function useStaffQueueControlState(staffId: string, initialDetail: StaffQueueDetail) {
  const router = useRouter();
  const [detail, setDetail] = React.useState<StaffQueueDetail>(initialDetail);
  const [processingAction, setProcessingAction] = React.useState<
    "call" | "complete" | "skip" | null
  >(null);
  const [confirmingSkip, setConfirmingSkip] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const queueId = detail.queue.id;

  const { refreshing, refreshDetail, connectionState } = useStaffDetailSync(
    staffId,
    queueId,
    setDetail,
    setErrorMessage
  );

  const callbacks = createStaffTicketCallbacks(
    {
      setProcessingAction,
      setConfirmingSkip,
      setErrorMessage,
      setStatusMessage,
      refreshDetail,
      refreshRouter: () => router.refresh(),
    },
    queueId
  );

  return {
    detail,
    refreshing,
    processingAction,
    confirmingSkip,
    errorMessage,
    statusMessage,
    connectionState,
    refreshDetail,
    setConfirmingSkip,
    ...callbacks,
  };
}

/**
 * Interactive Office Staff counter console for calling, completing, and skipping turns.
 */
export function StaffQueueControl({
  staffId,
  initialDetail,
}: StaffQueueControlProps): React.ReactElement {
  const state = useStaffQueueControlState(staffId, initialDetail);
  const { queue, currentlyCalledTicket, waitingTickets, recentActivity } = state.detail;

  return (
    <div className="space-y-6">
      <StaffControlToolbar
        connectionState={state.connectionState}
        refreshing={state.refreshing}
        onRefresh={() => void state.refreshDetail()}
      />
      <StaffQueueSummaryBanner queue={queue} />
      <StatusAlert variant="error" message={state.errorMessage} />
      <StatusAlert variant="success" message={state.statusMessage} />
      <StaffServingCard
        currentlyCalledTicket={currentlyCalledTicket}
        waitingCount={waitingTickets.length}
        processingAction={state.processingAction}
        confirmingSkip={state.confirmingSkip}
        onCallNext={state.onCallNext}
        onComplete={state.onComplete}
        onSetConfirmingSkip={state.setConfirmingSkip}
        onConfirmSkip={state.onConfirmSkip}
      />
      <StaffWaitingAndActivity waitingTickets={waitingTickets} recentActivity={recentActivity} />
    </div>
  );
}
