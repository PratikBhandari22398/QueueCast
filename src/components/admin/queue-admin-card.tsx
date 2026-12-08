"use client";

import * as React from "react";
import Link from "next/link";
import { Edit3, Power, UserPlus, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminQueueView, AssignedStaffMember } from "@/services/queue.service";

export interface EditQueueValues {
  name: string;
  officeName: string;
  ticketPrefix: string;
  description: string | null;
}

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
}: QueueAdminCardProps) {
  const [editName, setEditName] = React.useState(queue.name);
  const [editOffice, setEditOffice] = React.useState(queue.officeName);
  const [editPrefix, setEditPrefix] = React.useState(queue.ticketPrefix);
  const [editDescription, setEditDescription] = React.useState(queue.description ?? "");

  React.useEffect(() => {
    if (isEditing) {
      setEditName(queue.name);
      setEditOffice(queue.officeName);
      setEditPrefix(queue.ticketPrefix);
      setEditDescription(queue.description ?? "");
    }
  }, [isEditing, queue]);

  const availableStaff = eligibleStaff.filter(
    (member) => !queue.assignedStaff.some((assigned) => assigned.id === member.id)
  );
  const chosenStaffId = selectedStaffId || availableStaff[0]?.id || "";

  return (
    <article className="rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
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

          <div className="space-y-2 pt-2">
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

            {eligibleStaff.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No Office Staff accounts exist yet.{" "}
                <Link href="/admin/users" className="font-medium text-primary hover:underline">
                  Promote a user to Office Staff
                </Link>{" "}
                to assign counter staff here.
              </p>
            ) : availableStaff.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor={`assign-staff-${queue.id}`} className="sr-only">
                  Assign Office Staff to {queue.name}
                </Label>
                <select
                  id={`assign-staff-${queue.id}`}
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
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            type="button"
            variant={queue.isActive ? "outline" : "primary"}
            size="sm"
            disabled={isBusy}
            onClick={onToggleActive}
          >
            <Power className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {isBusy ? "Updating..." : queue.isActive ? "Deactivate" : "Activate"}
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
      </div>

      {isEditing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveEdit({
              name: editName.trim(),
              officeName: editOffice.trim(),
              ticketPrefix: editPrefix.trim().toUpperCase(),
              description: editDescription.trim() || null,
            });
          }}
          className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label htmlFor={`edit-name-${queue.id}`}>Queue Name</Label>
            <Input
              id={`edit-name-${queue.id}`}
              required
              minLength={2}
              maxLength={120}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              disabled={isBusy}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-office-${queue.id}`}>Office Name</Label>
            <Input
              id={`edit-office-${queue.id}`}
              required
              minLength={2}
              maxLength={120}
              value={editOffice}
              onChange={(e) => setEditOffice(e.target.value)}
              disabled={isBusy}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-prefix-${queue.id}`}>Ticket Prefix</Label>
            <Input
              id={`edit-prefix-${queue.id}`}
              required
              minLength={2}
              maxLength={8}
              pattern="^[A-Za-z0-9]{2,8}$"
              value={editPrefix}
              onChange={(e) => setEditPrefix(e.target.value.toUpperCase())}
              disabled={isBusy}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-desc-${queue.id}`}>Description</Label>
            <Input
              id={`edit-desc-${queue.id}`}
              maxLength={500}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              disabled={isBusy}
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => onToggleEdit(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isBusy}>
              {isBusy ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      ) : null}
    </article>
  );
}
