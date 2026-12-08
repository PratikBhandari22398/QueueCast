"use client";

import * as React from "react";
import { Clock, RefreshCw } from "lucide-react";
import { VerificationItemCard } from "@/components/admin/verification-item-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { StatusAlert } from "@/components/ui/status-alert";
import {
  useVerificationQueue,
  type VerificationQueueState,
  type VerificationStatusFilter,
} from "@/hooks/use-verification-queue";
import type { VerificationListItem } from "@/services/verification.service";

interface VerificationManagerProps {
  initialItems: VerificationListItem[];
  initialTotal: number;
}

const FILTER_OPTIONS: { value: VerificationStatusFilter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

function VerificationTabBar({
  filter,
  total,
  loading,
  onFilterChange,
}: {
  filter: VerificationStatusFilter;
  total: number;
  loading: boolean;
  onFilterChange: (nextFilter: VerificationStatusFilter) => void;
}): React.ReactElement {
  return (
    <div
      className="flex flex-wrap items-center gap-2 pt-3"
      role="tablist"
      aria-label="Filter verifications by status"
    >
      {FILTER_OPTIONS.map((option) => (
        <Button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={filter === option.value}
          variant={filter === option.value ? "primary" : "outline"}
          size="sm"
          onClick={() => onFilterChange(option.value)}
          disabled={loading}
        >
          {option.label}
        </Button>
      ))}
      <span className="ml-auto text-xs text-muted-foreground">
        {total} {total === 1 ? "record" : "records"}
      </span>
    </div>
  );
}

function VerificationHeader({ state }: { state: VerificationQueueState }): React.ReactElement {
  return (
    <CardHeader>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Student Verification Queue</CardTitle>
          <CardDescription>
            Inspect submitted Student IDs and approve or reject campus registration requests.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void state.loadRegistrations(state.filter, state.page)}
          disabled={state.loading}
        >
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${state.loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>
      <VerificationTabBar
        filter={state.filter}
        total={state.total}
        loading={state.loading}
        onFilterChange={state.handleFilterChange}
      />
    </CardHeader>
  );
}

function VerificationListBody({ state }: { state: VerificationQueueState }): React.ReactElement {
  if (state.loading) {
    return (
      <div className="rounded-lg border border-border bg-surface-muted p-8 text-center text-sm text-muted-foreground">
        Loading student registration records...
      </div>
    );
  }
  if (state.items.length === 0) {
    const filterLabel = state.filter === "all" ? "" : `${state.filter} `;
    return (
      <div className="rounded-lg border border-border bg-surface-muted p-8 text-center">
        <Clock className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">
          No {filterLabel}student registrations found.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          New student sign-ups awaiting verification will appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state.items.map((item) => (
        <VerificationItemCard
          key={item.id}
          item={item}
          isBusy={state.actionUserId === item.student_id}
          isRejectFormOpen={state.rejectingUserId === item.student_id}
          rejectionReason={state.rejectionReason}
          onApprove={(id, name) => void state.handleApprove(id, name)}
          onToggleRejectForm={state.toggleRejectForm}
          onRejectionReasonChange={state.setRejectionReason}
          onRejectSubmit={(e, id, name) => void state.handleRejectSubmit(e, id, name)}
        />
      ))}
    </div>
  );
}

/**
 * Administrator review table for approving or rejecting registered college Student IDs.
 */
export function VerificationManager({
  initialItems,
  initialTotal,
}: VerificationManagerProps): React.ReactElement {
  const state = useVerificationQueue(initialItems, initialTotal);

  return (
    <Card>
      <VerificationHeader state={state} />
      <CardContent className="space-y-4">
        <StatusAlert variant="error" message={state.errorMessage} />
        <StatusAlert variant="success" message={state.statusMessage} />
        <VerificationListBody state={state} />
        <PaginationControls
          page={state.page}
          totalPages={state.totalPages}
          loading={state.loading}
          ariaLabel="Student verification queue pagination"
          onPageChange={(nextPage) => void state.loadRegistrations(state.filter, nextPage)}
        />
      </CardContent>
    </Card>
  );
}
