"use client";

import * as React from "react";
import { CheckCircle2, Megaphone, SkipForward, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StaffTicketItem } from "@/services/staff.service";

interface StaffServingCardProps {
  currentlyCalledTicket: StaffTicketItem | null;
  waitingCount: number;
  processingAction: "call" | "complete" | "skip" | null;
  confirmingSkip: boolean;
  onCallNext: () => void;
  onComplete: (ticketId: string) => void;
  onSetConfirmingSkip: (open: boolean) => void;
  onConfirmSkip: (ticketId: string) => void;
}

/**
 * Active staff counter control card displaying the currently called turn and action controls.
 */
export function StaffServingCard({
  currentlyCalledTicket,
  waitingCount,
  processingAction,
  confirmingSkip,
  onCallNext,
  onComplete,
  onSetConfirmingSkip,
  onConfirmSkip,
}: StaffServingCardProps) {
  const isBusy = processingAction !== null;

  return (
    <Card className={currentlyCalledTicket ? "border-primary/50 shadow-sm" : undefined}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <UserCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          Counter Service Control
        </CardTitle>
        <CardDescription>
          Call the next waiting student in FIFO order, mark the current request complete, or record
          a no-show skip.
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
                  <p suppressHydrationWarning className="text-xs text-muted-foreground">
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
                  onClick={() => onComplete(currentlyCalledTicket.id)}
                >
                  <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {processingAction === "complete" ? "Completing..." : "Mark Completed"}
                </Button>

                <Button
                  type="button"
                  variant="danger"
                  size="md"
                  disabled={isBusy}
                  onClick={() => onSetConfirmingSkip(true)}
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
                    onClick={() => onSetConfirmingSkip(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => onConfirmSkip(currentlyCalledTicket.id)}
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
                {waitingCount > 0
                  ? `${waitingCount} waiting ${waitingCount === 1 ? "student is" : "students are"} ready in FIFO order.`
                  : "The waiting list is currently empty."}
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={isBusy || waitingCount === 0}
              onClick={onCallNext}
            >
              <Megaphone className="mr-2 h-4 w-4" aria-hidden="true" />
              {processingAction === "call" ? "Calling Next..." : "Call Next Student"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
