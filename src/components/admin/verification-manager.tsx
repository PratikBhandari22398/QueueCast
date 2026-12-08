"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Clock, RefreshCw } from "lucide-react";
import { VerificationItemCard } from "@/components/admin/verification-item-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { StatusAlert } from "@/components/ui/status-alert";
import type { VerificationListItem } from "@/services/verification.service";
import type { ApprovalStatus } from "@/types";

type StatusFilter = ApprovalStatus | "all";

interface VerificationManagerProps {
  initialItems: VerificationListItem[];
  initialTotal: number;
}

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

export function VerificationManager({ initialItems, initialTotal }: VerificationManagerProps) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<StatusFilter>("pending");
  const [items, setItems] = React.useState<VerificationListItem[]>(initialItems);
  const [total, setTotal] = React.useState<number>(initialTotal);
  const [page, setPage] = React.useState<number>(1);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [actionUserId, setActionUserId] = React.useState<string | null>(null);
  const [rejectingUserId, setRejectingUserId] = React.useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState<string>("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const loadRegistrations = React.useCallback(
    async (nextFilter: StatusFilter, nextPage: number) => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch(
          `/api/v1/admin/registrations?status=${encodeURIComponent(nextFilter)}&page=${nextPage}&limit=20`
        );
        const payload = (await response.json()) as {
          success: boolean;
          message?: string;
          data?: { items: VerificationListItem[]; total: number; page: number };
        };

        if (!response.ok || !payload.success || !payload.data) {
          setErrorMessage(payload.message ?? "Unable to load student verifications.");
          setLoading(false);
          return;
        }

        setItems(payload.data.items);
        setTotal(payload.data.total);
        setPage(payload.data.page);
        setLoading(false);
      } catch {
        setErrorMessage("Network error while loading student verifications.");
        setLoading(false);
      }
    },
    []
  );

  function handleFilterChange(nextFilter: StatusFilter) {
    setFilter(nextFilter);
    setRejectingUserId(null);
    setRejectionReason("");
    setStatusMessage(null);
    void loadRegistrations(nextFilter, 1);
  }

  async function handleApprove(studentUserId: string, studentName: string) {
    setActionUserId(studentUserId);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/admin/registrations/${studentUserId}/approve`, {
        method: "POST",
      });
      const payload = (await response.json()) as { success: boolean; message?: string };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to approve registration.");
        setActionUserId(null);
        return;
      }

      setStatusMessage(`Approved registration for ${studentName}.`);
      setActionUserId(null);
      setRejectingUserId(null);
      await loadRegistrations(filter, page);
      router.refresh();
    } catch {
      setErrorMessage("Network error while approving registration.");
      setActionUserId(null);
    }
  }

  async function handleRejectSubmit(
    event: React.FormEvent<HTMLFormElement>,
    studentUserId: string,
    studentName: string
  ) {
    event.preventDefault();
    const trimmed = rejectionReason.trim();
    if (trimmed.length < 3) {
      setErrorMessage("Please provide a rejection reason of at least 3 characters.");
      return;
    }

    setActionUserId(studentUserId);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/admin/registrations/${studentUserId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: trimmed }),
      });
      const payload = (await response.json()) as { success: boolean; message?: string };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to reject registration.");
        setActionUserId(null);
        return;
      }

      setStatusMessage(`Rejected registration for ${studentName}.`);
      setActionUserId(null);
      setRejectingUserId(null);
      setRejectionReason("");
      await loadRegistrations(filter, page);
      router.refresh();
    } catch {
      setErrorMessage("Network error while rejecting registration.");
      setActionUserId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <Card>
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
            onClick={() => void loadRegistrations(filter, page)}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>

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
              onClick={() => handleFilterChange(option.value)}
              disabled={loading}
            >
              {option.label}
            </Button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            {total} {total === 1 ? "record" : "records"}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <StatusAlert variant="error" message={errorMessage} />
        <StatusAlert variant="success" message={statusMessage} />

        {loading ? (
          <div className="rounded-lg border border-border bg-surface-muted p-8 text-center text-sm text-muted-foreground">
            Loading student registration records...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface-muted p-8 text-center">
            <Clock className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">
              No {filter === "all" ? "" : `${filter} `}student registrations found.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              New student sign-ups awaiting verification will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <VerificationItemCard
                key={item.id}
                item={item}
                isBusy={actionUserId === item.student_id}
                isRejectFormOpen={rejectingUserId === item.student_id}
                rejectionReason={rejectionReason}
                onApprove={(id, name) => void handleApprove(id, name)}
                onToggleRejectForm={(id, open) => {
                  setRejectingUserId(open ? id : null);
                  setRejectionReason("");
                  setErrorMessage(null);
                }}
                onRejectionReasonChange={setRejectionReason}
                onRejectSubmit={(e, id, name) => void handleRejectSubmit(e, id, name)}
              />
            ))}
          </div>
        )}

        <PaginationControls
          page={page}
          totalPages={totalPages}
          loading={loading}
          ariaLabel="Student verification queue pagination"
          onPageChange={(nextPage) => void loadRegistrations(filter, nextPage)}
        />
      </CardContent>
    </Card>
  );
}
