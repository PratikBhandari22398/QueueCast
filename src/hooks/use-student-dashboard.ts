"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useStudentQueueRealtime } from "@/hooks/use-student-queue-realtime";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";
import type { UserNotificationItem } from "@/services/notification.service";
import type { StudentQueueView } from "@/services/queue.service";
import type { StudentTicketHistoryItem, TicketWithMetrics } from "@/services/ticket.service";

export interface StudentDashboardInitialData {
  studentId: string;
  initialQueues: StudentQueueView[];
  initialActiveTickets: TicketWithMetrics[];
  initialRejoinableSkipped: StudentTicketHistoryItem[];
  initialRecentHistory: StudentTicketHistoryItem[];
  initialNotifications: UserNotificationItem[];
  initialUnreadCount: number;
}

export interface StudentDashboardState {
  queues: StudentQueueView[];
  activeTickets: TicketWithMetrics[];
  rejoinableSkipped: StudentTicketHistoryItem[];
  recentHistory: StudentTicketHistoryItem[];
  notifications: UserNotificationItem[];
  unreadCount: number;
  refreshing: boolean;
  joiningQueueId: string | null;
  rejoiningTicketId: string | null;
  markingNotificationId: string | null;
  errorMessage: string | null;
  statusMessage: string | null;
  connectionState: RealtimeConnectionState;
  refreshSnapshot: () => Promise<void>;
  handleJoinQueue: (queue: StudentQueueView) => Promise<void>;
  handleRejoinSkipped: (skippedTicket: StudentTicketHistoryItem) => Promise<void>;
  handleMarkNotificationRead: (notificationId: string) => Promise<void>;
}

const NOTIFICATIONS_PREVIEW_LIMIT = 10;
const RECENT_HISTORY_LIMIT = 5;

async function fetchApiData<T>(url: string): Promise<T | null> {
  const response = await fetch(url);
  const payload = (await response.json()) as { success: boolean; data?: T };
  if (!response.ok || !payload.success || !payload.data) {
    return null;
  }
  return payload.data;
}

interface SnapshotPayloads {
  queues?: StudentQueueView[];
  tickets?: TicketWithMetrics[];
  rejoinableSkipped?: StudentTicketHistoryItem[];
  notifications?: UserNotificationItem[];
  unreadCount?: number;
  history?: StudentTicketHistoryItem[];
}

async function fetchSnapshotPayloads(): Promise<SnapshotPayloads> {
  const [queuesData, ticketsData, notificationsData, historyData] = await Promise.all([
    fetchApiData<{ queues: StudentQueueView[] }>("/api/v1/queues"),
    fetchApiData<{ tickets: TicketWithMetrics[]; rejoinableSkipped?: StudentTicketHistoryItem[] }>(
      "/api/v1/students/me/tickets/active"
    ),
    fetchApiData<{ items: UserNotificationItem[]; unreadCount: number }>(
      `/api/v1/notifications?limit=${NOTIFICATIONS_PREVIEW_LIMIT}`
    ),
    fetchApiData<{ items: StudentTicketHistoryItem[] }>(
      `/api/v1/students/me/tickets?limit=${RECENT_HISTORY_LIMIT}`
    ),
  ]);

  return {
    ...(queuesData ? { queues: queuesData.queues } : {}),
    ...(ticketsData ? { tickets: ticketsData.tickets } : {}),
    ...(ticketsData?.rejoinableSkipped ? { rejoinableSkipped: ticketsData.rejoinableSkipped } : {}),
    ...(notificationsData
      ? { notifications: notificationsData.items, unreadCount: notificationsData.unreadCount }
      : {}),
    ...(historyData ? { history: historyData.items } : {}),
  };
}

async function submitTicketMutation(
  url: string,
  fallbackError: string,
  networkError: string
): Promise<{ ticket: TicketWithMetrics | null; error: string | null }> {
  try {
    const response = await fetch(url, { method: "POST" });
    const payload = (await response.json()) as {
      success: boolean;
      message?: string;
      data?: { ticket: TicketWithMetrics };
    };
    if (!response.ok || !payload.success || !payload.data) {
      return { ticket: null, error: payload.message ?? fallbackError };
    }
    return { ticket: payload.data.ticket, error: null };
  } catch {
    return { ticket: null, error: networkError };
  }
}

async function requestNotificationRead(notificationId: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/v1/notifications/${notificationId}/read`, {
      method: "PATCH",
    });
    const payload = (await response.json()) as { success: boolean; message?: string };
    if (!response.ok || !payload.success) {
      return payload.message ?? "Unable to mark notification as read.";
    }
    return null;
  } catch {
    return "Network error while updating notification.";
  }
}

interface SnapshotSetters {
  setQueues: React.Dispatch<React.SetStateAction<StudentQueueView[]>>;
  setActiveTickets: React.Dispatch<React.SetStateAction<TicketWithMetrics[]>>;
  setRejoinableSkipped: React.Dispatch<React.SetStateAction<StudentTicketHistoryItem[]>>;
  setNotifications: React.Dispatch<React.SetStateAction<UserNotificationItem[]>>;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
  setRecentHistory: React.Dispatch<React.SetStateAction<StudentTicketHistoryItem[]>>;
}

function applySnapshotPayloads(next: SnapshotPayloads, setters: SnapshotSetters): void {
  if (next.queues) {
    setters.setQueues(next.queues);
  }
  if (next.tickets) {
    setters.setActiveTickets(next.tickets);
  }
  if (next.rejoinableSkipped) {
    setters.setRejoinableSkipped(next.rejoinableSkipped);
  }
  if (next.notifications) {
    setters.setNotifications(next.notifications);
  }
  if (next.unreadCount !== undefined) {
    setters.setUnreadCount(next.unreadCount);
  }
  if (next.history) {
    setters.setRecentHistory(next.history);
  }
}

interface TicketActionParams {
  url: string;
  fallbackError: string;
  networkError: string;
  formatSuccess: (ticket: TicketWithMetrics) => string;
  clearBusy: () => void;
  refreshSnapshot: () => Promise<void>;
  setErrorMessage: (msg: string | null) => void;
  setStatusMessage: (msg: string | null) => void;
  onRouterRefresh: () => void;
}

async function runTicketMutationAction(params: TicketActionParams): Promise<void> {
  params.setErrorMessage(null);
  params.setStatusMessage(null);
  const result = await submitTicketMutation(params.url, params.fallbackError, params.networkError);
  params.clearBusy();
  if (!result.ticket) {
    params.setErrorMessage(result.error ?? params.fallbackError);
    if (result.error !== params.networkError) {
      await params.refreshSnapshot();
    }
    return;
  }
  params.setStatusMessage(params.formatSuccess(result.ticket));
  await params.refreshSnapshot();
  params.onRouterRefresh();
}

function useStudentTicketHandlers(
  refreshSnapshot: () => Promise<void>,
  setErrorMessage: (msg: string | null) => void,
  setStatusMessage: (msg: string | null) => void
): {
  joiningQueueId: string | null;
  rejoiningTicketId: string | null;
  handleJoinQueue: (queue: StudentQueueView) => Promise<void>;
  handleRejoinSkipped: (skippedTicket: StudentTicketHistoryItem) => Promise<void>;
} {
  const router = useRouter();
  const [joiningQueueId, setJoiningQueueId] = React.useState<string | null>(null);
  const [rejoiningTicketId, setRejoiningTicketId] = React.useState<string | null>(null);
  const common = {
    refreshSnapshot,
    setErrorMessage,
    setStatusMessage,
    onRouterRefresh: () => router.refresh(),
  };

  async function handleJoinQueue(queue: StudentQueueView): Promise<void> {
    setJoiningQueueId(queue.id);
    await runTicketMutationAction({
      ...common,
      url: `/api/v1/queues/${queue.id}/tickets`,
      fallbackError: "Unable to join queue.",
      networkError: "Network error while joining queue. Please try again.",
      formatSuccess: (ticket) => `Ticket ${ticket.ticketCode} issued for ${ticket.queueName}.`,
      clearBusy: () => setJoiningQueueId(null),
    });
  }

  async function handleRejoinSkipped(skippedTicket: StudentTicketHistoryItem): Promise<void> {
    setRejoiningTicketId(skippedTicket.id);
    await runTicketMutationAction({
      ...common,
      url: `/api/v1/students/me/tickets/${skippedTicket.id}/rejoin`,
      fallbackError: "Unable to rejoin queue.",
      networkError: "Network error while rejoining queue. Please try again.",
      formatSuccess: (ticket) =>
        `Rejoined ${ticket.queueName} with new ticket ${ticket.ticketCode} at the end of the line.`,
      clearBusy: () => setRejoiningTicketId(null),
    });
  }

  return { joiningQueueId, rejoiningTicketId, handleJoinQueue, handleRejoinSkipped };
}

function useStudentSnapshot(
  data: StudentDashboardInitialData,
  setErrorMessage: (msg: string | null) => void
) {
  const [queues, setQueues] = React.useState(data.initialQueues);
  const [activeTickets, setActiveTickets] = React.useState(data.initialActiveTickets);
  const [rejoinableSkipped, setRejoinableSkipped] = React.useState(data.initialRejoinableSkipped);
  const [recentHistory, setRecentHistory] = React.useState(data.initialRecentHistory);
  const [notifications, setNotifications] = React.useState(data.initialNotifications);
  const [unreadCount, setUnreadCount] = React.useState(data.initialUnreadCount);
  const [refreshing, setRefreshing] = React.useState(false);

  const refreshSnapshot = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await fetchSnapshotPayloads();
      applySnapshotPayloads(next, {
        setQueues,
        setActiveTickets,
        setRejoinableSkipped,
        setNotifications,
        setUnreadCount,
        setRecentHistory,
      });
    } catch {
      setErrorMessage("Unable to refresh live queue data. Please retry.");
    } finally {
      setRefreshing(false);
    }
  }, [setErrorMessage]);

  const markLocalNotificationRead = React.useCallback((notificationId: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === notificationId ? { ...item, isRead: true } : item))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  }, []);

  return {
    queues,
    activeTickets,
    rejoinableSkipped,
    recentHistory,
    notifications,
    unreadCount,
    refreshing,
    refreshSnapshot,
    markLocalNotificationRead,
  };
}

/**
 * Manages client state, realtime snapshot reconciliation, and student ticket actions.
 */
export function useStudentDashboard(data: StudentDashboardInitialData): StudentDashboardState {
  const [markingNotificationId, setMarkingNotificationId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const { markLocalNotificationRead, ...snapshot } = useStudentSnapshot(data, setErrorMessage);
  const connectionState = useStudentQueueRealtime(data.studentId, true, () => {
    void snapshot.refreshSnapshot();
  });
  const ticketActions = useStudentTicketHandlers(
    snapshot.refreshSnapshot,
    setErrorMessage,
    setStatusMessage
  );

  async function handleMarkNotificationRead(notificationId: string): Promise<void> {
    setMarkingNotificationId(notificationId);
    setErrorMessage(null);
    const error = await requestNotificationRead(notificationId);
    setMarkingNotificationId(null);
    if (error) {
      setErrorMessage(error);
      return;
    }
    markLocalNotificationRead(notificationId);
  }

  return {
    ...snapshot,
    ...ticketActions,
    markingNotificationId,
    errorMessage,
    statusMessage,
    connectionState,
    handleMarkNotificationRead,
  };
}
