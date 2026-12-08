"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock, RefreshCw, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

function formatTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function getDecisionBadgeVariant(decision: ApprovalStatus): "warning" | "success" | "danger" {
  switch (decision) {
    case "approved":
      return "success";
    case "rejected":
      return "danger";
    case "pending":
      return "warning";
  }
}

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
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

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
            {items.map((item) => {
              const isBusy = actionUserId === item.student_id;
              const isRejectFormOpen = rejectingUserId === item.student_id;

              return (
                <article
                  key={item.id}
                  className="rounded-lg border border-border bg-surface p-4 transition-colors"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-foreground">
                          {item.student.full_name}
                        </h3>
                        <Badge variant={getDecisionBadgeVariant(item.decision)}>
                          {item.decision.toUpperCase()}
                        </Badge>
                      </div>

                      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="inline text-muted-foreground">Email: </dt>
                          <dd className="inline font-medium text-foreground">
                            {item.student.college_email || "Not available"}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-muted-foreground">Student ID: </dt>
                          <dd className="inline font-mono font-medium text-foreground">
                            {item.student_id_number}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-muted-foreground">Department: </dt>
                          <dd className="inline text-foreground">
                            {item.department ?? "Not specified"}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-muted-foreground">Submitted: </dt>
                          <dd suppressHydrationWarning className="inline text-foreground">
                            {formatTimestamp(item.submitted_at)}
                          </dd>
                        </div>
                      </dl>

                      {item.rejection_reason ? (
                        <p className="rounded-md bg-danger/10 px-2.5 py-1.5 text-xs text-danger">
                          Rejection reason: {item.rejection_reason}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {item.decision !== "approved" ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() =>
                            void handleApprove(item.student_id, item.student.full_name)
                          }
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {isBusy ? "Processing..." : "Approve"}
                        </Button>
                      ) : null}

                      {item.decision !== "rejected" ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingUserId(isRejectFormOpen ? null : item.student_id);
                            setRejectionReason("");
                            setErrorMessage(null);
                          }}
                        >
                          <XCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {isRejectFormOpen ? "Cancel" : "Reject"}
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {isRejectFormOpen ? (
                    <form
                      onSubmit={(e) =>
                        void handleRejectSubmit(e, item.student_id, item.student.full_name)
                      }
                      className="mt-4 space-y-3 border-t border-border pt-3"
                    >
                      <div className="space-y-1.5">
                        <Label htmlFor={`reject-reason-${item.id}`}>
                          Rejection Reason (Required)
                        </Label>
                        <Input
                          id={`reject-reason-${item.id}`}
                          name="reason"
                          required
                          minLength={3}
                          maxLength={500}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="e.g., Student ID could not be matched with registrar records."
                          disabled={isBusy}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingUserId(null);
                            setRejectionReason("");
                          }}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" variant="danger" size="sm" disabled={isBusy}>
                          {isBusy ? "Submitting rejection..." : "Confirm Rejection"}
                        </Button>
                      </div>
                    </form>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
            <span className="text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading || page <= 1}
                onClick={() => void loadRegistrations(filter, page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading || page >= totalPages}
                onClick={() => void loadRegistrations(filter, page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
