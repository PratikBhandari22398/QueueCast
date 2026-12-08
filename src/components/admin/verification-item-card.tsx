"use client";

import * as React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { VerificationListItem } from "@/services/verification.service";
import type { ApprovalStatus } from "@/types";

function getDecisionBadgeVariant(decision: ApprovalStatus): "warning" | "success" | "danger" {
  switch (decision) {
    case "approved":
      return "success";
    case "rejected":
      return "danger";
    default:
      return "warning";
  }
}

export interface VerificationItemCardProps {
  item: VerificationListItem;
  isBusy: boolean;
  isRejectFormOpen: boolean;
  rejectionReason: string;
  onApprove: (studentId: string, fullName: string) => void;
  onToggleRejectForm: (studentId: string, open: boolean) => void;
  onRejectionReasonChange: (value: string) => void;
  onRejectSubmit: (
    event: React.FormEvent<HTMLFormElement>,
    studentId: string,
    fullName: string
  ) => void;
}

function VerificationDetailsList({ item }: { item: VerificationListItem }): React.ReactElement {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-foreground">{item.student.full_name}</h3>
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
          <dd className="inline font-mono font-medium text-foreground">{item.student_id_number}</dd>
        </div>
        <div>
          <dt className="inline text-muted-foreground">Department: </dt>
          <dd className="inline text-foreground">{item.department ?? "Not specified"}</dd>
        </div>
        <div>
          <dt className="inline text-muted-foreground">Submitted: </dt>
          <dd suppressHydrationWarning className="inline text-foreground">
            {new Date(item.submitted_at).toLocaleString()}
          </dd>
        </div>
      </dl>

      {item.rejection_reason ? (
        <p className="rounded-md bg-danger/10 px-2.5 py-1.5 text-xs text-danger">
          Rejection reason: {item.rejection_reason}
        </p>
      ) : null}
    </div>
  );
}

function RejectionForm({
  item,
  isBusy,
  rejectionReason,
  onRejectionReasonChange,
  onCancel,
  onSubmit,
}: {
  item: VerificationListItem;
  isBusy: boolean;
  rejectionReason: string;
  onRejectionReasonChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}): React.ReactElement {
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3 border-t border-border pt-3">
      <div className="space-y-1.5">
        <Label htmlFor={`reject-reason-${item.id}`}>Rejection Reason (Required)</Label>
        <Input
          id={`reject-reason-${item.id}`}
          name="reason"
          required
          minLength={3}
          maxLength={500}
          value={rejectionReason}
          onChange={(e) => onRejectionReasonChange(e.target.value)}
          placeholder="e.g., Student ID could not be matched with registrar records."
          disabled={isBusy}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" size="sm" disabled={isBusy}>
          {isBusy ? "Submitting rejection..." : "Confirm Rejection"}
        </Button>
      </div>
    </form>
  );
}

function VerificationActionButtons({
  item,
  isBusy,
  isRejectFormOpen,
  onApprove,
  onToggleRejectForm,
}: {
  item: VerificationListItem;
  isBusy: boolean;
  isRejectFormOpen: boolean;
  onApprove: (studentId: string, fullName: string) => void;
  onToggleRejectForm: (studentId: string, open: boolean) => void;
}): React.ReactElement {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {item.decision !== "approved" ? (
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={isBusy}
          onClick={() => onApprove(item.student_id, item.student.full_name)}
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
          onClick={() => onToggleRejectForm(item.student_id, !isRejectFormOpen)}
        >
          <XCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {isRejectFormOpen ? "Cancel" : "Reject"}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Displays a pending/reviewed student verification card with Admin approve & reject controls.
 */
export function VerificationItemCard({
  item,
  isBusy,
  isRejectFormOpen,
  rejectionReason,
  onApprove,
  onToggleRejectForm,
  onRejectionReasonChange,
  onRejectSubmit,
}: VerificationItemCardProps): React.ReactElement {
  return (
    <article className="rounded-lg border border-border bg-surface p-4 transition-colors">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <VerificationDetailsList item={item} />
        <VerificationActionButtons
          item={item}
          isBusy={isBusy}
          isRejectFormOpen={isRejectFormOpen}
          onApprove={onApprove}
          onToggleRejectForm={onToggleRejectForm}
        />
      </div>

      {isRejectFormOpen ? (
        <RejectionForm
          item={item}
          isBusy={isBusy}
          rejectionReason={rejectionReason}
          onRejectionReasonChange={onRejectionReasonChange}
          onCancel={() => onToggleRejectForm(item.student_id, false)}
          onSubmit={(e) => onRejectSubmit(e, item.student_id, item.student.full_name)}
        />
      ) : null}
    </article>
  );
}
