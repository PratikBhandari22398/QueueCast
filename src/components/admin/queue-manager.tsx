"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Layers, RefreshCw } from "lucide-react";
import { CreateQueueCard, type CreateQueueValues } from "@/components/admin/create-queue-card";
import { type EditQueueValues, QueueAdminCard } from "@/components/admin/queue-admin-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusAlert } from "@/components/ui/status-alert";
import type { AdminQueueView, AssignedStaffMember } from "@/services/queue.service";

interface QueueManagerProps {
  initialQueues: AdminQueueView[];
  eligibleStaff: AssignedStaffMember[];
}

/**
 * Administrator console section for creating, toggling, editing, and staffing campus queues.
 */
export function QueueManager({ initialQueues, eligibleStaff }: QueueManagerProps) {
  const router = useRouter();
  const [queues, setQueues] = React.useState<AdminQueueView[]>(initialQueues);
  const [selectedStaffByQueue, setSelectedStaffByQueue] = React.useState<Record<string, string>>(
    {}
  );
  const [loading, setLoading] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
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

  async function handleCreate(values: CreateQueueValues): Promise<boolean> {
    setCreating(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/v1/admin/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { queue: AdminQueueView };
      };

      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to create queue.");
        setCreating(false);
        return false;
      }

      setStatusMessage(
        `Created queue "${payload.data.queue.name}" (${payload.data.queue.ticketPrefix}).`
      );
      setCreating(false);
      await refreshQueues();
      router.refresh();
      return true;
    } catch {
      setErrorMessage("Network error while creating queue.");
      setCreating(false);
      return false;
    }
  }

  async function runQueueMutation(params: {
    queueId: string;
    url: string;
    method: "POST" | "PATCH" | "DELETE";
    body?: unknown;
    defaultError: string;
    networkError: string;
    onSuccess: (payload: {
      success: boolean;
      message?: string;
      data?: { queue: AdminQueueView };
    }) => void;
  }) {
    setBusyId(params.queueId);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(params.url, {
        method: params.method,
        ...(params.body !== undefined
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(params.body) }
          : {}),
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { queue: AdminQueueView };
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? params.defaultError);
        setBusyId(null);
        return;
      }

      params.onSuccess(payload);
      setBusyId(null);
      await refreshQueues();
      router.refresh();
    } catch {
      setErrorMessage(params.networkError);
      setBusyId(null);
    }
  }

  function handleSaveEdit(queueId: string, values: EditQueueValues) {
    void runQueueMutation({
      queueId,
      url: `/api/v1/admin/queues/${queueId}`,
      method: "PATCH",
      body: values,
      defaultError: "Unable to update queue.",
      networkError: "Network error while updating queue.",
      onSuccess: (payload) => {
        setEditingId(null);
        setStatusMessage(`Updated "${payload.data?.queue.name ?? "queue"}".`);
      },
    });
  }

  function handleToggleActive(queue: AdminQueueView) {
    const endpoint = queue.isActive
      ? `/api/v1/admin/queues/${queue.id}/deactivate`
      : `/api/v1/admin/queues/${queue.id}/activate`;
    void runQueueMutation({
      queueId: queue.id,
      url: endpoint,
      method: "POST",
      defaultError: "Unable to change queue active state.",
      networkError: "Network error while toggling queue status.",
      onSuccess: () => {
        setStatusMessage(
          `${queue.name} is now ${queue.isActive ? "inactive (closed to new joins)" : "active"}.`
        );
      },
    });
  }

  function handleAssignStaff(queueId: string, chosenStaffId: string) {
    if (!chosenStaffId) {
      setErrorMessage("Select an eligible Office Staff member to assign.");
      return;
    }
    void runQueueMutation({
      queueId,
      url: `/api/v1/admin/queues/${queueId}/staff`,
      method: "POST",
      body: { staffId: chosenStaffId },
      defaultError: "Unable to assign staff member.",
      networkError: "Network error while assigning staff member.",
      onSuccess: () => {
        setStatusMessage("Office Staff member assigned to queue.");
        setSelectedStaffByQueue((prev) => ({ ...prev, [queueId]: "" }));
      },
    });
  }

  return (
    <div className="space-y-6">
      <StatusAlert variant="error" message={errorMessage} />
      <StatusAlert variant="success" message={statusMessage} />

      <CreateQueueCard creating={creating} onCreate={handleCreate} />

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
              {queues.map((queue) => (
                <QueueAdminCard
                  key={queue.id}
                  queue={queue}
                  eligibleStaff={eligibleStaff}
                  isBusy={busyId === queue.id}
                  isEditing={editingId === queue.id}
                  selectedStaffId={selectedStaffByQueue[queue.id] ?? ""}
                  onSelectStaff={(staffId) =>
                    setSelectedStaffByQueue((prev) => ({ ...prev, [queue.id]: staffId }))
                  }
                  onAssignStaff={(staffId) => handleAssignStaff(queue.id, staffId)}
                  onUnassignStaff={(staffId, fullName) =>
                    void runQueueMutation({
                      queueId: queue.id,
                      url: `/api/v1/admin/queues/${queue.id}/staff/${staffId}`,
                      method: "DELETE",
                      defaultError: "Unable to remove staff assignment.",
                      networkError: "Network error while removing staff assignment.",
                      onSuccess: () => setStatusMessage(`Removed ${fullName} from queue.`),
                    })
                  }
                  onToggleActive={() => handleToggleActive(queue)}
                  onToggleEdit={(open) => {
                    setEditingId(open ? queue.id : null);
                    setErrorMessage(null);
                    setStatusMessage(null);
                  }}
                  onSaveEdit={(values) => handleSaveEdit(queue.id, values)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
