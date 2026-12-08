"use client";

import * as React from "react";
import { Edit3, Power } from "lucide-react";
import { QueueEditForm, type EditQueueValues } from "@/components/admin/queue-edit-form";
import { QueueStaffPanel } from "@/components/admin/queue-staff-assignment";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminQueueView, AssignedStaffMember } from "@/services/queue.service";

export type { EditQueueValues };

interface QueueAdminCardProps {
  queue: AdminQueueView;
  eligibleStaff: AssignedStaffMember[];
  isBusy: boolean;
  isEditing: boolean;
  selectedStaffId: string;
  onSelectStaff: (staffId: string) => void;
  onAssignStaff: (staffId: string) => void;
  onUnassignStaff: (staffId: string, fullName: string) => void;
  onToggleActive: () => void;
  onToggleEdit: (open: boolean) => void;
  onSaveEdit: (values: EditQueueValues) => void;
}

function getToggleLabel(isBusy: boolean, isActive: boolean): string {
  if (isBusy) {
    return "Updating...";
  }
  return isActive ? "Deactivate" : "Activate";
}

function QueueOverviewStats({ queue }: { queue: AdminQueueView }): React.ReactElement {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-foreground">{queue.name}</h3>
        <Badge variant={queue.isActive ? "success" : "outline"}>
          {queue.isActive ? "Active" : "Inactive"}
        </Badge>
        <Badge variant="primary">Prefix: {queue.ticketPrefix}</Badge>
      </div>
      <p className="text-sm font-medium text-muted-foreground">
        Office: <span className="text-foreground">{queue.officeName}</span>
      </p>
      {queue.description ? (
        <p className="text-sm text-muted-foreground">{queue.description}</p>
      ) : null}
      <dl className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-xs text-muted-foreground">
        <div>
          <dt className="inline">Currently Serving: </dt>
          <dd className="inline font-mono font-semibold text-foreground">
            {queue.currentTicketCode ?? "None"}
          </dd>
        </div>
        <div>
          <dt className="inline">Waiting: </dt>
          <dd className="inline font-semibold text-foreground">{queue.waitingCount}</dd>
        </div>
        <div>
          <dt className="inline">In Service (Called): </dt>
          <dd className="inline font-semibold text-foreground">{queue.calledCount}</dd>
        </div>
      </dl>
    </>
  );
}

function QueueActionButtons({
  isActive,
  isBusy,
  isEditing,
  onToggleActive,
  onToggleEdit,
}: {
  isActive: boolean;
  isBusy: boolean;
  isEditing: boolean;
  onToggleActive: () => void;
  onToggleEdit: (open: boolean) => void;
}): React.ReactElement {
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      <Button
        type="button"
        variant={isActive ? "outline" : "primary"}
        size="sm"
        disabled={isBusy}
        onClick={onToggleActive}
      >
        <Power className="mr-1.5 h-4 w-4" aria-hidden="true" />
        {getToggleLabel(isBusy, isActive)}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isBusy}
        onClick={() => onToggleEdit(!isEditing)}
      >
        <Edit3 className="mr-1.5 h-4 w-4" aria-hidden="true" />
        {isEditing ? "Cancel Edit" : "Edit"}
      </Button>
    </div>
  );
}

/**
 * Single campus queue card with live stats, staff assignments, lock/unlock toggle, and inline editor.
 */
export function QueueAdminCard({
  queue,
  eligibleStaff,
  isBusy,
  isEditing,
  selectedStaffId,
  onSelectStaff,
  onAssignStaff,
  onUnassignStaff,
  onToggleActive,
  onToggleEdit,
  onSaveEdit,
}: QueueAdminCardProps): React.ReactElement {
  return (
    <article className="rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <QueueOverviewStats queue={queue} />
          <QueueStaffPanel
            queue={queue}
            eligibleStaff={eligibleStaff}
            selectedStaffId={selectedStaffId}
            isBusy={isBusy}
            onSelectStaff={onSelectStaff}
            onAssignStaff={onAssignStaff}
            onUnassignStaff={onUnassignStaff}
          />
        </div>
        <QueueActionButtons
          isActive={queue.isActive}
          isBusy={isBusy}
          isEditing={isEditing}
          onToggleActive={onToggleActive}
          onToggleEdit={onToggleEdit}
        />
      </div>

      <QueueEditForm
        queue={queue}
        isEditing={isEditing}
        isBusy={isBusy}
        onToggleEdit={onToggleEdit}
        onSaveEdit={onSaveEdit}
      />
    </article>
  );
}
