"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminQueueView } from "@/services/queue.service";

export interface EditQueueValues {
  name: string;
  officeName: string;
  ticketPrefix: string;
  description: string | null;
}

function QueueEditPrimaryFields({
  queueId,
  editName,
  editOffice,
  isBusy,
  onNameChange,
  onOfficeChange,
}: {
  queueId: string;
  editName: string;
  editOffice: string;
  isBusy: boolean;
  onNameChange: (value: string) => void;
  onOfficeChange: (value: string) => void;
}): React.ReactElement {
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor={`edit-name-${queueId}`}>Queue Name</Label>
        <Input
          id={`edit-name-${queueId}`}
          required
          minLength={2}
          maxLength={120}
          value={editName}
          onChange={(e) => onNameChange(e.target.value)}
          disabled={isBusy}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`edit-office-${queueId}`}>Office Name</Label>
        <Input
          id={`edit-office-${queueId}`}
          required
          minLength={2}
          maxLength={120}
          value={editOffice}
          onChange={(e) => onOfficeChange(e.target.value)}
          disabled={isBusy}
        />
      </div>
    </>
  );
}

function QueueEditSecondaryFields({
  queueId,
  editPrefix,
  editDescription,
  isBusy,
  onPrefixChange,
  onDescriptionChange,
}: {
  queueId: string;
  editPrefix: string;
  editDescription: string;
  isBusy: boolean;
  onPrefixChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
}): React.ReactElement {
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor={`edit-prefix-${queueId}`}>Ticket Prefix</Label>
        <Input
          id={`edit-prefix-${queueId}`}
          required
          minLength={2}
          maxLength={8}
          pattern="^[A-Za-z0-9]{2,8}$"
          value={editPrefix}
          onChange={(e) => onPrefixChange(e.target.value.toUpperCase())}
          disabled={isBusy}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`edit-desc-${queueId}`}>Description</Label>
        <Input
          id={`edit-desc-${queueId}`}
          maxLength={500}
          value={editDescription}
          onChange={(e) => onDescriptionChange(e.target.value)}
          disabled={isBusy}
        />
      </div>
    </>
  );
}

function useQueueEditState(queue: AdminQueueView, isEditing: boolean) {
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

  return {
    editName,
    editOffice,
    editPrefix,
    editDescription,
    setEditName,
    setEditOffice,
    setEditPrefix,
    setEditDescription,
  };
}

function QueueEditActions({
  isBusy,
  onCancel,
}: {
  isBusy: boolean;
  onCancel: () => void;
}): React.ReactElement {
  return (
    <div className="flex justify-end gap-2 sm:col-span-2">
      <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" size="sm" disabled={isBusy}>
        {isBusy ? "Saving..." : "Save Changes"}
      </Button>
    </div>
  );
}

function toEditQueuePayload(edit: ReturnType<typeof useQueueEditState>): EditQueueValues {
  return {
    name: edit.editName.trim(),
    officeName: edit.editOffice.trim(),
    ticketPrefix: edit.editPrefix.trim().toUpperCase(),
    description: edit.editDescription.trim() || null,
  };
}

/**
 * Inline queue edit form rendered beneath an expanded QueueAdminCard.
 */
export function QueueEditForm({
  queue,
  isEditing,
  isBusy,
  onToggleEdit,
  onSaveEdit,
}: {
  queue: AdminQueueView;
  isEditing: boolean;
  isBusy: boolean;
  onToggleEdit: (open: boolean) => void;
  onSaveEdit: (values: EditQueueValues) => void;
}): React.ReactElement | null {
  const edit = useQueueEditState(queue, isEditing);

  if (!isEditing) {
    return null;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    onSaveEdit(toEditQueuePayload(edit));
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2"
    >
      <QueueEditPrimaryFields
        queueId={queue.id}
        editName={edit.editName}
        editOffice={edit.editOffice}
        isBusy={isBusy}
        onNameChange={edit.setEditName}
        onOfficeChange={edit.setEditOffice}
      />
      <QueueEditSecondaryFields
        queueId={queue.id}
        editPrefix={edit.editPrefix}
        editDescription={edit.editDescription}
        isBusy={isBusy}
        onPrefixChange={edit.setEditPrefix}
        onDescriptionChange={edit.setEditDescription}
      />
      <QueueEditActions isBusy={isBusy} onCancel={() => onToggleEdit(false)} />
    </form>
  );
}
