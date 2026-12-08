"use client";

import * as React from "react";
import Link from "next/link";
import { UserPlus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { AdminQueueView, AssignedStaffMember } from "@/services/queue.service";

function AssignedStaffList({
  queue,
  isBusy,
  onUnassignStaff,
}: {
  queue: AdminQueueView;
  isBusy: boolean;
  onUnassignStaff: (staffId: string, fullName: string) => void;
}): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <Users className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Assigned Staff:</span>
      {queue.assignedStaff.length === 0 ? (
        <span className="italic">None assigned</span>
      ) : (
        queue.assignedStaff.map((staff) => (
          <span
            key={staff.id}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-foreground"
          >
            <span>{staff.fullName}</span>
            <button
              type="button"
              disabled={isBusy}
              aria-label={`Remove ${staff.fullName} from ${queue.name}`}
              onClick={() => onUnassignStaff(staff.id, staff.fullName)}
              className="rounded-full p-0.5 text-muted-foreground hover:bg-danger/15 hover:text-danger disabled:opacity-50"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        ))
      )}
    </div>
  );
}

function StaffSelectDropdown({
  queueId,
  queueName,
  availableStaff,
  chosenStaffId,
  isBusy,
  onSelectStaff,
}: {
  queueId: string;
  queueName: string;
  availableStaff: AssignedStaffMember[];
  chosenStaffId: string;
  isBusy: boolean;
  onSelectStaff: (staffId: string) => void;
}): React.ReactElement {
  return (
    <>
      <Label htmlFor={`assign-staff-${queueId}`} className="sr-only">
        Assign Office Staff to {queueName}
      </Label>
      <select
        id={`assign-staff-${queueId}`}
        value={chosenStaffId}
        disabled={isBusy}
        onChange={(e) => onSelectStaff(e.target.value)}
        className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
      >
        {availableStaff.map((member) => (
          <option key={member.id} value={member.id}>
            {member.fullName} ({member.collegeEmail})
          </option>
        ))}
      </select>
    </>
  );
}

interface AssignStaffControlProps {
  queueId: string;
  queueName: string;
  eligibleStaffCount: number;
  availableStaff: AssignedStaffMember[];
  chosenStaffId: string;
  isBusy: boolean;
  onSelectStaff: (staffId: string) => void;
  onAssignStaff: (staffId: string) => void;
}

function AssignStaffControl({
  queueId,
  queueName,
  eligibleStaffCount,
  availableStaff,
  chosenStaffId,
  isBusy,
  onSelectStaff,
  onAssignStaff,
}: AssignStaffControlProps): React.ReactElement | null {
  if (eligibleStaffCount === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No Office Staff accounts exist yet.{" "}
        <Link href="/admin/users" className="font-medium text-primary hover:underline">
          Promote a user to Office Staff
        </Link>{" "}
        to assign counter staff here.
      </p>
    );
  }
  if (availableStaff.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StaffSelectDropdown
        queueId={queueId}
        queueName={queueName}
        availableStaff={availableStaff}
        chosenStaffId={chosenStaffId}
        isBusy={isBusy}
        onSelectStaff={onSelectStaff}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isBusy}
        onClick={() => onAssignStaff(chosenStaffId)}
      >
        <UserPlus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
        Assign Staff
      </Button>
    </div>
  );
}

function getAvailableStaffForQueue(
  eligibleStaff: AssignedStaffMember[],
  queue: AdminQueueView,
  selectedStaffId: string
): { availableStaff: AssignedStaffMember[]; chosenStaffId: string } {
  const availableStaff = eligibleStaff.filter(
    (member) => !queue.assignedStaff.some((assigned) => assigned.id === member.id)
  );
  return {
    availableStaff,
    chosenStaffId: selectedStaffId || availableStaff[0]?.id || "",
  };
}

/**
 * Displays assigned Office Staff pills and dropdown selector for assigning eligible staff to a queue.
 */
export function QueueStaffPanel({
  queue,
  eligibleStaff,
  selectedStaffId,
  isBusy,
  onSelectStaff,
  onAssignStaff,
  onUnassignStaff,
}: {
  queue: AdminQueueView;
  eligibleStaff: AssignedStaffMember[];
  selectedStaffId: string;
  isBusy: boolean;
  onSelectStaff: (staffId: string) => void;
  onAssignStaff: (staffId: string) => void;
  onUnassignStaff: (staffId: string, fullName: string) => void;
}): React.ReactElement {
  const { availableStaff, chosenStaffId } = getAvailableStaffForQueue(
    eligibleStaff,
    queue,
    selectedStaffId
  );

  return (
    <div className="space-y-2 pt-2">
      <AssignedStaffList queue={queue} isBusy={isBusy} onUnassignStaff={onUnassignStaff} />
      <AssignStaffControl
        queueId={queue.id}
        queueName={queue.name}
        eligibleStaffCount={eligibleStaff.length}
        availableStaff={availableStaff}
        chosenStaffId={chosenStaffId}
        isBusy={isBusy}
        onSelectStaff={onSelectStaff}
        onAssignStaff={onAssignStaff}
      />
    </div>
  );
}
