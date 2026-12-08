"use client";

import * as React from "react";
import { Layers, RefreshCw } from "lucide-react";
import { CreateQueueCard } from "@/components/admin/create-queue-card";
import { QueueAdminCard } from "@/components/admin/queue-admin-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusAlert } from "@/components/ui/status-alert";
import { useAdminQueues, type AdminQueuesState } from "@/hooks/use-admin-queues";
import type { AdminQueueView, AssignedStaffMember } from "@/services/queue.service";

interface QueueManagerProps {
  initialQueues: AdminQueueView[];
  eligibleStaff: AssignedStaffMember[];
}

function ConfiguredQueuesHeader({
  loading,
  onRefresh,
}: {
  loading: boolean;
  onRefresh: () => void;
}): React.ReactElement {
  return (
    <CardHeader>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Configured Campus Queues</CardTitle>
          <CardDescription>
            Real-time PostgreSQL queue records, live waiting counts, and assigned counter staff.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={loading}>
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>
    </CardHeader>
  );
}

function ConfiguredQueuesBody({
  state,
  eligibleStaff,
}: {
  state: AdminQueuesState;
  eligibleStaff: AssignedStaffMember[];
}): React.ReactElement {
  if (state.loading && state.queues.length === 0) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-24 animate-pulse rounded-lg border border-border bg-surface-muted" />
        <div className="h-24 animate-pulse rounded-lg border border-border bg-surface-muted" />
      </div>
    );
  }
  if (state.queues.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface-muted p-8 text-center">
        <Layers className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">No campus queues created yet.</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Use the form above to create an administrative office queue.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {state.queues.map((queue) => (
        <QueueAdminCard
          key={queue.id}
          queue={queue}
          eligibleStaff={eligibleStaff}
          isBusy={state.busyId === queue.id}
          isEditing={state.editingId === queue.id}
          selectedStaffId={state.selectedStaffByQueue[queue.id] ?? ""}
          onSelectStaff={(staffId) => state.setSelectedStaff(queue.id, staffId)}
          onAssignStaff={(staffId) => state.handleAssignStaff(queue.id, staffId)}
          onUnassignStaff={(staffId, fullName) =>
            state.handleUnassignStaff(queue.id, staffId, fullName)
          }
          onToggleActive={() => state.handleToggleActive(queue)}
          onToggleEdit={(open) => state.setEditingQueue(open, queue.id)}
          onSaveEdit={(values) => state.handleSaveEdit(queue.id, values)}
        />
      ))}
    </div>
  );
}

/**
 * Administrator console section for creating, toggling, editing, and staffing campus queues.
 */
export function QueueManager({
  initialQueues,
  eligibleStaff,
}: QueueManagerProps): React.ReactElement {
  const state = useAdminQueues(initialQueues);

  return (
    <div className="space-y-6">
      <StatusAlert variant="error" message={state.errorMessage} />
      <StatusAlert variant="success" message={state.statusMessage} />
      <CreateQueueCard creating={state.creating} onCreate={state.handleCreate} />
      <Card>
        <ConfiguredQueuesHeader
          loading={state.loading}
          onRefresh={() => void state.refreshQueues()}
        />
        <CardContent className="space-y-4">
          <ConfiguredQueuesBody state={state} eligibleStaff={eligibleStaff} />
        </CardContent>
      </Card>
    </div>
  );
}
