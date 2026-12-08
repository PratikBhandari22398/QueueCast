"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Layers,
  Plus,
  Power,
  RefreshCw,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminQueueView, AssignedStaffMember } from "@/services/queue.service";

interface QueueManagerProps {
  initialQueues: AdminQueueView[];
  eligibleStaff: AssignedStaffMember[];
}

export function QueueManager({ initialQueues, eligibleStaff }: QueueManagerProps) {
  const router = useRouter();
  const [queues, setQueues] = React.useState<AdminQueueView[]>(initialQueues);
  const [selectedStaffByQueue, setSelectedStaffByQueue] = React.useState<Record<string, string>>(
    {}
  );
  const [loading, setLoading] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);

  const [createName, setCreateName] = React.useState("");
  const [createOffice, setCreateOffice] = React.useState("");
  const [createPrefix, setCreatePrefix] = React.useState("");
  const [createDescription, setCreateDescription] = React.useState("");
  const [createActive, setCreateActive] = React.useState(false);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editOffice, setEditOffice] = React.useState("");
  const [editPrefix, setEditPrefix] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const refreshQueues = React.useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/v1/admin/queues");
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { queues: AdminQueueView[] };
      };
      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to load campus queues.");
        setLoading(false);
        return;
      }
      setQueues(payload.data.queues);
      setLoading(false);
    } catch {
      setErrorMessage("Network error while loading queues.");
      setLoading(false);
    }
  }, []);

  async function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/v1/admin/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          officeName: createOffice.trim(),
          ticketPrefix: createPrefix.trim().toUpperCase(),
          description: createDescription.trim() || null,
          isActive: createActive,
        }),
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { queue: AdminQueueView };
      };

      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to create queue.");
        setCreating(false);
        return;
      }

      setCreateName("");
      setCreateOffice("");
      setCreatePrefix("");
      setCreateDescription("");
      setCreateActive(false);
      setStatusMessage(
        `Created queue "${payload.data.queue.name}" (${payload.data.queue.ticketPrefix}).`
      );
      setCreating(false);
      await refreshQueues();
      router.refresh();
    } catch {
      setErrorMessage("Network error while creating queue.");
      setCreating(false);
    }
  }

  function startEditing(queue: AdminQueueView) {
    setEditingId(queue.id);
    setEditName(queue.name);
    setEditOffice(queue.officeName);
    setEditPrefix(queue.ticketPrefix);
    setEditDescription(queue.description ?? "");
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function handleEditSubmit(event: React.FormEvent<HTMLFormElement>, queueId: string) {
    event.preventDefault();
    setBusyId(queueId);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/admin/queues/${queueId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          officeName: editOffice.trim(),
          ticketPrefix: editPrefix.trim().toUpperCase(),
          description: editDescription.trim() || null,
        }),
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { queue: AdminQueueView };
      };

      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to update queue.");
        setBusyId(null);
        return;
      }

      setEditingId(null);
      setStatusMessage(`Updated "${payload.data.queue.name}".`);
      setBusyId(null);
      await refreshQueues();
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating queue.");
      setBusyId(null);
    }
  }

  async function handleToggleActive(queue: AdminQueueView) {
    setBusyId(queue.id);
    setErrorMessage(null);
    setStatusMessage(null);
    const endpoint = queue.isActive
      ? `/api/v1/admin/queues/${queue.id}/deactivate`
      : `/api/v1/admin/queues/${queue.id}/activate`;

    try {
      const response = await fetch(endpoint, { method: "POST" });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to change queue active state.");
        setBusyId(null);
        return;
      }

      setStatusMessage(
        `${queue.name} is now ${queue.isActive ? "inactive (closed to new joins)" : "active"}.`
      );
      setBusyId(null);
      await refreshQueues();
      router.refresh();
    } catch {
      setErrorMessage("Network error while toggling queue status.");
      setBusyId(null);
    }
  }

  async function handleAssignStaff(queueId: string) {
    const unassignedStaff = eligibleStaff.filter(
      (member) =>
        !queues.find((q) => q.id === queueId)?.assignedStaff.some((s) => s.id === member.id)
    );
    const chosenStaffId = selectedStaffByQueue[queueId] || unassignedStaff[0]?.id;
    if (!chosenStaffId) {
      setErrorMessage("Select an eligible Office Staff member to assign.");
      return;
    }

    setBusyId(queueId);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/admin/queues/${queueId}/staff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: chosenStaffId }),
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to assign staff member.");
        setBusyId(null);
        return;
      }

      setStatusMessage("Office Staff member assigned to queue.");
      setSelectedStaffByQueue((prev) => ({ ...prev, [queueId]: "" }));
      setBusyId(null);
      await refreshQueues();
      router.refresh();
    } catch {
      setErrorMessage("Network error while assigning staff member.");
      setBusyId(null);
    }
  }

  async function handleUnassignStaff(queueId: string, staffId: string, staffName: string) {
    setBusyId(queueId);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/admin/queues/${queueId}/staff/${staffId}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to remove staff assignment.");
        setBusyId(null);
        return;
      }

      setStatusMessage(`Removed ${staffName} from queue.`);
      setBusyId(null);
      await refreshQueues();
      router.refresh();
    } catch {
      setErrorMessage("Network error while removing staff assignment.");
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Plus className="h-5 w-5 text-primary" aria-hidden="true" />
            Create Campus Queue
          </CardTitle>
          <CardDescription>
            Configure a new administrative queue, office location, and ticket code prefix.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-queue-name">Queue Name</Label>
              <Input
                id="create-queue-name"
                required
                minLength={2}
                maxLength={120}
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="e.g., Bonafide Certificate Desk"
                disabled={creating}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-queue-office">Office Location / Name</Label>
              <Input
                id="create-queue-office"
                required
                minLength={2}
                maxLength={120}
                value={createOffice}
                onChange={(e) => setCreateOffice(e.target.value)}
                placeholder="e.g., Student Affairs Block A, Room 104"
                disabled={creating}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-queue-prefix">
                Ticket Prefix (2–8 uppercase letters/numbers)
              </Label>
              <Input
                id="create-queue-prefix"
                required
                minLength={2}
                maxLength={8}
                pattern="^[A-Za-z0-9]{2,8}$"
                value={createPrefix}
                onChange={(e) => setCreatePrefix(e.target.value.toUpperCase())}
                placeholder="e.g., BON"
                disabled={creating}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-queue-description">Description (Optional)</Label>
              <Input
                id="create-queue-description"
                maxLength={500}
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
                placeholder="What services or documents this counter handles"
                disabled={creating}
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                id="create-queue-active"
                type="checkbox"
                checked={createActive}
                onChange={(e) => setCreateActive(e.target.checked)}
                disabled={creating}
                className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
              />
              <Label htmlFor="create-queue-active" className="font-normal">
                Activate queue immediately so approved students can join
              </Label>
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" disabled={creating}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {creating ? "Creating queue..." : "Create Queue"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Configured Campus Queues</CardTitle>
              <CardDescription>
                Real-time PostgreSQL queue records, live waiting counts, and assigned counter staff.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshQueues()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {loading && queues.length === 0 ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-24 animate-pulse rounded-lg border border-border bg-surface-muted" />
              <div className="h-24 animate-pulse rounded-lg border border-border bg-surface-muted" />
            </div>
          ) : queues.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface-muted p-8 text-center">
              <Layers className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No campus queues created yet.</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use the form above to create an administrative office queue.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {queues.map((queue) => {
                const isBusy = busyId === queue.id;
                const isEditing = editingId === queue.id;

                return (
                  <article
                    key={queue.id}
                    className="rounded-lg border border-border bg-surface p-4"
                  >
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
                            <dd className="inline font-semibold text-foreground">
                              {queue.waitingCount}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline">In Service (Called): </dt>
                            <dd className="inline font-semibold text-foreground">
                              {queue.calledCount}
                            </dd>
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
                                    onClick={() =>
                                      void handleUnassignStaff(queue.id, staff.id, staff.fullName)
                                    }
                                    className="rounded-full p-0.5 text-muted-foreground hover:bg-danger/15 hover:text-danger disabled:opacity-50"
                                  >
                                    <X className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                </span>
                              ))
                            )}
                          </div>

                          {(() => {
                            const availableStaff = eligibleStaff.filter(
                              (m) => !queue.assignedStaff.some((s) => s.id === m.id)
                            );
                            if (eligibleStaff.length === 0) {
                              return (
                                <p className="text-xs text-muted-foreground">
                                  No Office Staff accounts exist yet.{" "}
                                  <a
                                    href="/admin/users"
                                    className="font-medium text-primary hover:underline"
                                  >
                                    Promote a user to Office Staff
                                  </a>{" "}
                                  to assign counter staff here.
                                </p>
                              );
                            }
                            if (availableStaff.length === 0) {
                              return null;
                            }
                            const currentChoice =
                              selectedStaffByQueue[queue.id] || availableStaff[0]?.id || "";
                            return (
                              <div className="flex flex-wrap items-center gap-2">
                                <Label htmlFor={`assign-staff-${queue.id}`} className="sr-only">
                                  Assign Office Staff to {queue.name}
                                </Label>
                                <select
                                  id={`assign-staff-${queue.id}`}
                                  value={currentChoice}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    setSelectedStaffByQueue((prev) => ({
                                      ...prev,
                                      [queue.id]: e.target.value,
                                    }))
                                  }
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
                                  onClick={() => void handleAssignStaff(queue.id)}
                                >
                                  <UserPlus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                  Assign Staff
                                </Button>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button
                          type="button"
                          variant={queue.isActive ? "outline" : "primary"}
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleToggleActive(queue)}
                        >
                          <Power className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {isBusy ? "Updating..." : queue.isActive ? "Deactivate" : "Activate"}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => (isEditing ? setEditingId(null) : startEditing(queue))}
                        >
                          <Edit3 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {isEditing ? "Cancel Edit" : "Edit"}
                        </Button>
                      </div>
                    </div>

                    {isEditing ? (
                      <form
                        onSubmit={(e) => void handleEditSubmit(e, queue.id)}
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
                            onClick={() => setEditingId(null)}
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
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
