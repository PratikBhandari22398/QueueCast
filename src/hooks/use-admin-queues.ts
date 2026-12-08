"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { CreateQueueValues } from "@/components/admin/create-queue-card";
import type { EditQueueValues } from "@/components/admin/queue-admin-card";
import type { AdminQueueView } from "@/services/queue.service";

interface QueueApiPayload {
  success: boolean;
  message?: string;
  data?: { queues?: AdminQueueView[]; queue?: AdminQueueView };
}

interface SendQueueRequestOptions {
  url: string;
  method: "POST" | "PATCH" | "DELETE";
  fallbackError: string;
  networkError: string;
  body?: unknown;
}

async function fetchQueuesList(): Promise<{
  queues: AdminQueueView[] | null;
  error: string | null;
}> {
  try {
    const response = await fetch("/api/v1/admin/queues");
    const payload = (await response.json()) as QueueApiPayload;
    if (!response.ok || !payload.success || !payload.data?.queues) {
      return { queues: null, error: payload.message ?? "Unable to load campus queues." };
    }
    return { queues: payload.data.queues, error: null };
  } catch {
    return { queues: null, error: "Network error while loading queues." };
  }
}

async function sendQueueRequest(
  opts: SendQueueRequestOptions
): Promise<{ queue?: AdminQueueView; error: string | null }> {
  try {
    const init: RequestInit = { method: opts.method };
    if (opts.body !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(opts.body);
    }
    const response = await fetch(opts.url, init);
    const payload = (await response.json()) as QueueApiPayload;
    if (!response.ok || !payload.success) {
      return { error: payload.message ?? opts.fallbackError };
    }
    return payload.data?.queue ? { queue: payload.data.queue, error: null } : { error: null };
  } catch {
    return { error: opts.networkError };
  }
}

export interface AdminQueuesState {
  queues: AdminQueueView[];
  selectedStaffByQueue: Record<string, string>;
  loading: boolean;
  busyId: string | null;
  creating: boolean;
  editingId: string | null;
  errorMessage: string | null;
  statusMessage: string | null;
  refreshQueues: () => Promise<void>;
  handleCreate: (values: CreateQueueValues) => Promise<boolean>;
  handleSaveEdit: (queueId: string, values: EditQueueValues) => void;
  handleToggleActive: (queue: AdminQueueView) => void;
  handleAssignStaff: (queueId: string, chosenStaffId: string) => void;
  handleUnassignStaff: (queueId: string, staffId: string, fullName: string) => void;
  setSelectedStaff: (queueId: string, staffId: string) => void;
  setEditingQueue: (open: boolean, queueId: string) => void;
}

interface MutationOptions {
  queueId: string;
  url: string;
  method: "POST" | "PATCH" | "DELETE";
  body?: unknown;
  defaultError: string;
  networkError: string;
  onSuccess: (queue?: AdminQueueView) => void;
}

function useQueueMutations(
  refreshQueues: () => Promise<void>,
  setErrorMessage: (msg: string | null) => void,
  setStatusMessage: (msg: string | null) => void
) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function runQueueMutation(opts: MutationOptions): Promise<void> {
    setBusyId(opts.queueId);
    setErrorMessage(null);
    setStatusMessage(null);
    const result = await sendQueueRequest({
      url: opts.url,
      method: opts.method,
      fallbackError: opts.defaultError,
      networkError: opts.networkError,
      body: opts.body,
    });
    setBusyId(null);
    if (result.error) {
      setErrorMessage(result.error);
      return;
    }
    opts.onSuccess(result.queue);
    await refreshQueues();
    router.refresh();
  }

  return { busyId, runQueueMutation, router };
}

interface ActionHandlersDeps {
  runQueueMutation: (opts: MutationOptions) => Promise<void>;
  setErrorMessage: (msg: string | null) => void;
  setStatusMessage: (msg: string | null) => void;
  setEditingId: (id: string | null) => void;
  setSelectedStaffByQueue: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

function createQueueEditAndToggleHandlers(deps: ActionHandlersDeps) {
  function handleSaveEdit(queueId: string, values: EditQueueValues): void {
    void deps.runQueueMutation({
      queueId,
      url: `/api/v1/admin/queues/${queueId}`,
      method: "PATCH",
      body: values,
      defaultError: "Unable to update queue.",
      networkError: "Network error while updating queue.",
      onSuccess: (queue) => {
        deps.setEditingId(null);
        deps.setStatusMessage(`Updated "${queue?.name ?? "queue"}".`);
      },
    });
  }

  function handleToggleActive(queue: AdminQueueView): void {
    const endpoint = queue.isActive
      ? `/api/v1/admin/queues/${queue.id}/deactivate`
      : `/api/v1/admin/queues/${queue.id}/activate`;
    void deps.runQueueMutation({
      queueId: queue.id,
      url: endpoint,
      method: "POST",
      defaultError: "Unable to change queue active state.",
      networkError: "Network error while toggling queue status.",
      onSuccess: () =>
        deps.setStatusMessage(
          `${queue.name} is now ${queue.isActive ? "inactive (closed to new joins)" : "active"}.`
        ),
    });
  }

  return { handleSaveEdit, handleToggleActive };
}

function createQueueStaffHandlers(deps: ActionHandlersDeps) {
  function handleAssignStaff(queueId: string, chosenStaffId: string): void {
    if (!chosenStaffId) {
      deps.setErrorMessage("Select an eligible Office Staff member to assign.");
      return;
    }
    void deps.runQueueMutation({
      queueId,
      url: `/api/v1/admin/queues/${queueId}/staff`,
      method: "POST",
      body: { staffId: chosenStaffId },
      defaultError: "Unable to assign staff member.",
      networkError: "Network error while assigning staff member.",
      onSuccess: () => {
        deps.setStatusMessage("Office Staff member assigned to queue.");
        deps.setSelectedStaffByQueue((prev) => ({ ...prev, [queueId]: "" }));
      },
    });
  }

  function handleUnassignStaff(queueId: string, staffId: string, fullName: string): void {
    void deps.runQueueMutation({
      queueId,
      url: `/api/v1/admin/queues/${queueId}/staff/${staffId}`,
      method: "DELETE",
      defaultError: "Unable to remove staff assignment.",
      networkError: "Network error while removing staff assignment.",
      onSuccess: () => deps.setStatusMessage(`Removed ${fullName} from queue.`),
    });
  }

  return { handleAssignStaff, handleUnassignStaff };
}

function useCreateQueueMutation(
  refreshQueues: () => Promise<void>,
  setErrorMessage: (msg: string | null) => void,
  setStatusMessage: (msg: string | null) => void
) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);

  async function handleCreate(values: CreateQueueValues): Promise<boolean> {
    setCreating(true);
    setErrorMessage(null);
    setStatusMessage(null);
    const res = await sendQueueRequest({
      url: "/api/v1/admin/queues",
      method: "POST",
      fallbackError: "Unable to create queue.",
      networkError: "Network error while creating queue.",
      body: values,
    });
    setCreating(false);
    if (res.error || !res.queue) {
      setErrorMessage(res.error ?? "Unable to create queue.");
      return false;
    }
    setStatusMessage(`Created queue "${res.queue.name}" (${res.queue.ticketPrefix}).`);
    await refreshQueues();
    router.refresh();
    return true;
  }

  return { creating, handleCreate };
}

function useQueuesDirectoryState(initialQueues: AdminQueueView[]) {
  const [queues, setQueues] = React.useState<AdminQueueView[]>(initialQueues);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const refreshQueues = React.useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const res = await fetchQueuesList();
    setLoading(false);
    if (res.queues) {
      setQueues(res.queues);
      return;
    }
    setErrorMessage(res.error);
  }, []);

  return {
    queues,
    loading,
    errorMessage,
    setErrorMessage,
    statusMessage,
    setStatusMessage,
    refreshQueues,
  };
}

/**
 * Coordinates Admin queue list hydration, creation, editing, toggling, and staff assignment state.
 */
export function useAdminQueues(initialQueues: AdminQueueView[]): AdminQueuesState {
  const { setErrorMessage, setStatusMessage, refreshQueues, ...list } =
    useQueuesDirectoryState(initialQueues);
  const [selectedStaffByQueue, setSelectedStaffByQueue] = React.useState<Record<string, string>>(
    {}
  );
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const { busyId, runQueueMutation } = useQueueMutations(
    refreshQueues,
    setErrorMessage,
    setStatusMessage
  );
  const { creating, handleCreate } = useCreateQueueMutation(
    refreshQueues,
    setErrorMessage,
    setStatusMessage
  );
  const deps = {
    runQueueMutation,
    setErrorMessage,
    setStatusMessage,
    setEditingId,
    setSelectedStaffByQueue,
  };

  return {
    ...list,
    refreshQueues,
    selectedStaffByQueue,
    busyId,
    creating,
    editingId,
    handleCreate,
    ...createQueueEditAndToggleHandlers(deps),
    ...createQueueStaffHandlers(deps),
    setSelectedStaff: (queueId, staffId) =>
      setSelectedStaffByQueue((prev) => ({ ...prev, [queueId]: staffId })),
    setEditingQueue: (open, queueId) => {
      setEditingId(open ? queueId : null);
      setErrorMessage(null);
      setStatusMessage(null);
    },
  };
}
