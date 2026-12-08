"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  History,
  Layers,
  MapPin,
  Radio,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useStudentQueueRealtime } from "@/hooks/use-student-queue-realtime";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";
import type { UserNotificationItem } from "@/services/notification.service";
import type { StudentQueueView } from "@/services/queue.service";
import type { StudentTicketHistoryItem, TicketWithMetrics } from "@/services/ticket.service";
import type { NotificationType, TicketStatus } from "@/types";

interface StudentQueueDashboardProps {
  studentId: string;
  initialQueues: StudentQueueView[];
  initialActiveTickets: TicketWithMetrics[];
  initialRejoinableSkipped: StudentTicketHistoryItem[];
  initialRecentHistory: StudentTicketHistoryItem[];
  initialNotifications: UserNotificationItem[];
  initialUnreadCount: number;
}

function getConnectionBadge(state: RealtimeConnectionState): {
  label: string;
  variant: "success" | "warning" | "danger" | "outline";
} {
  switch (state) {
    case "subscribed":
      return { label: "Live Sync Active", variant: "success" };
    case "connecting":
      return { label: "Connecting Live...", variant: "outline" };
    case "reconnecting":
      return { label: "Reconnecting...", variant: "warning" };
    case "error":
      return { label: "Live Sync Offline", variant: "danger" };
  }
}

function getTicketStatusBadge(status: TicketStatus): {
  label: string;
  variant: "primary" | "success" | "warning" | "danger" | "outline";
} {
  switch (status) {
    case "called":
      return { label: "CALLED — GO TO COUNTER", variant: "success" };
    case "waiting":
      return { label: "WAITING", variant: "primary" };
    case "completed":
      return { label: "COMPLETED", variant: "outline" };
    case "skipped":
      return { label: "SKIPPED / NO-SHOW", variant: "danger" };
  }
}

function getNotificationBadge(type: NotificationType): {
  label: string;
  variant: "warning" | "success" | "danger" | "outline";
} {
  switch (type) {
    case "two_ahead":
      return { label: "2 Ahead Alert", variant: "warning" };
    case "called":
      return { label: "Turn Called", variant: "success" };
    case "skipped":
      return { label: "Skipped", variant: "danger" };
    case "completed":
      return { label: "Completed", variant: "outline" };
  }
}

export function StudentQueueDashboard({
  studentId,
  initialQueues,
  initialActiveTickets,
  initialRejoinableSkipped,
  initialRecentHistory,
  initialNotifications,
  initialUnreadCount,
}: StudentQueueDashboardProps) {
  const router = useRouter();
  const [queues, setQueues] = React.useState<StudentQueueView[]>(initialQueues);
  const [activeTickets, setActiveTickets] =
    React.useState<TicketWithMetrics[]>(initialActiveTickets);
  const [rejoinableSkipped, setRejoinableSkipped] =
    React.useState<StudentTicketHistoryItem[]>(initialRejoinableSkipped);
  const [recentHistory, setRecentHistory] =
    React.useState<StudentTicketHistoryItem[]>(initialRecentHistory);
  const [notifications, setNotifications] =
    React.useState<UserNotificationItem[]>(initialNotifications);
  const [unreadCount, setUnreadCount] = React.useState<number>(initialUnreadCount);

  const [refreshing, setRefreshing] = React.useState(false);
  const [joiningQueueId, setJoiningQueueId] = React.useState<string | null>(null);
  const [rejoiningTicketId, setRejoiningTicketId] = React.useState<string | null>(null);
  const [markingNotificationId, setMarkingNotificationId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const refreshSnapshot = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const [queuesRes, ticketsRes, notificationsRes, historyRes] = await Promise.all([
        fetch("/api/v1/queues"),
        fetch("/api/v1/students/me/tickets/active"),
        fetch("/api/v1/notifications?limit=10"),
        fetch("/api/v1/students/me/tickets?limit=5"),
      ]);

      const [queuesJson, ticketsJson, notificationsJson, historyJson] = (await Promise.all([
        queuesRes.json(),
        ticketsRes.json(),
        notificationsRes.json(),
        historyRes.json(),
      ])) as [
        { success: boolean; message?: string; data?: { queues: StudentQueueView[] } },
        {
          success: boolean;
          message?: string;
          data?: {
            tickets: TicketWithMetrics[];
            rejoinableSkipped?: StudentTicketHistoryItem[];
          };
        },
        {
          success: boolean;
          message?: string;
          data?: { items: UserNotificationItem[]; unreadCount: number };
        },
        {
          success: boolean;
          message?: string;
          data?: { items: StudentTicketHistoryItem[] };
        },
      ];

      if (queuesRes.ok && queuesJson.success && queuesJson.data) {
        setQueues(queuesJson.data.queues);
      }
      if (ticketsRes.ok && ticketsJson.success && ticketsJson.data) {
        setActiveTickets(ticketsJson.data.tickets);
        if (ticketsJson.data.rejoinableSkipped) {
          setRejoinableSkipped(ticketsJson.data.rejoinableSkipped);
        }
      }
      if (notificationsRes.ok && notificationsJson.success && notificationsJson.data) {
        setNotifications(notificationsJson.data.items);
        setUnreadCount(notificationsJson.data.unreadCount);
      }
      if (historyRes.ok && historyJson.success && historyJson.data) {
        setRecentHistory(historyJson.data.items);
      }
    } catch {
      setErrorMessage("Unable to refresh live queue data. Please retry.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  const connectionState = useStudentQueueRealtime(studentId, true, () => {
    void refreshSnapshot();
  });

  async function handleJoinQueue(queue: StudentQueueView) {
    setJoiningQueueId(queue.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/queues/${queue.id}/tickets`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { ticket: TicketWithMetrics };
      };

      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to join queue.");
        setJoiningQueueId(null);
        await refreshSnapshot();
        return;
      }

      setStatusMessage(
        `Ticket ${payload.data.ticket.ticketCode} issued for ${payload.data.ticket.queueName}.`
      );
      setJoiningQueueId(null);
      await refreshSnapshot();
      router.refresh();
    } catch {
      setErrorMessage("Network error while joining queue. Please try again.");
      setJoiningQueueId(null);
    }
  }

  async function handleRejoinSkipped(skippedTicket: StudentTicketHistoryItem) {
    setRejoiningTicketId(skippedTicket.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/students/me/tickets/${skippedTicket.id}/rejoin`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { ticket: TicketWithMetrics };
      };

      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to rejoin queue.");
        setRejoiningTicketId(null);
        await refreshSnapshot();
        return;
      }

      setStatusMessage(
        `Rejoined ${payload.data.ticket.queueName} with new ticket ${payload.data.ticket.ticketCode} at the end of the line.`
      );
      setRejoiningTicketId(null);
      await refreshSnapshot();
      router.refresh();
    } catch {
      setErrorMessage("Network error while rejoining queue. Please try again.");
      setRejoiningTicketId(null);
    }
  }

  async function handleMarkNotificationRead(notificationId: string) {
    setMarkingNotificationId(notificationId);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/v1/notifications/${notificationId}/read`, {
        method: "PATCH",
      });
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to mark notification as read.");
        setMarkingNotificationId(null);
        return;
      }

      setNotifications((prev) =>
        prev.map((item) => (item.id === notificationId ? { ...item, isRead: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      setMarkingNotificationId(null);
    } catch {
      setErrorMessage("Network error while updating notification.");
      setMarkingNotificationId(null);
    }
  }

  const connectionBadge = getConnectionBadge(connectionState);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">Queue Telemetry</span>
          <Badge variant={connectionBadge.variant}>{connectionBadge.label}</Badge>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refreshSnapshot()}
          disabled={refreshing}
        >
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {refreshing ? "Refreshing..." : "Refresh Snapshot"}
        </Button>
      </div>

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

      {rejoinableSkipped.length > 0 ? (
        <section aria-labelledby="skipped-rejoin-heading">
          <Card className="border-danger/40 bg-danger/5">
            <CardHeader>
              <CardTitle id="skipped-rejoin-heading" className="text-lg text-danger">
                Missed Turn — Ticket Marked Skipped / No-Show
              </CardTitle>
              <CardDescription>
                Your previous ticket was marked skipped because your turn was missed. Rejoining
                issues a brand-new ticket placed at the end of the active queue (prior positions are
                never restored).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {rejoinableSkipped.map((skipped) => (
                <div
                  key={skipped.id}
                  data-testid="skipped-ticket-row"
                  className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {skipped.ticketCode}
                      </span>
                      <Badge variant="danger">SKIPPED / NO-SHOW</Badge>
                    </div>
                    <p className="text-sm font-medium text-foreground">{skipped.queueName}</p>
                    <p className="text-xs text-muted-foreground">{skipped.officeName}</p>
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={rejoiningTicketId === skipped.id}
                    onClick={() => void handleRejoinSkipped(skipped)}
                  >
                    <Ticket className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {rejoiningTicketId === skipped.id ? "Rejoining..." : "Rejoin Queue"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      ) : null}

      <section aria-labelledby="notifications-heading">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle id="notifications-heading" className="flex items-center gap-2 text-lg">
                <Bell className="h-5 w-5 text-primary" aria-hidden="true" />
                Turn Notifications
              </CardTitle>
              <div className="flex items-center gap-2">
                {unreadCount > 0 ? (
                  <Badge variant="warning">{unreadCount} unread</Badge>
                ) : (
                  <Badge variant="outline">All caught up</Badge>
                )}
                <Link href="/student/notifications" className={getButtonClassName("outline", "sm")}>
                  Notification Center
                  <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
            <CardDescription>
              Real-time alerts when two waiting students remain ahead of you or when your ticket
              status changes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {notifications.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface-muted p-4 text-sm text-muted-foreground">
                No notifications yet. You will be alerted automatically when two waiting students
                remain ahead of your ticket.
              </p>
            ) : (
              <ul className="space-y-2.5" aria-live="polite">
                {notifications.map((note) => {
                  const typeBadge = getNotificationBadge(note.type);
                  return (
                    <li
                      key={note.id}
                      className={`flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                        note.isRead ? "border-border bg-surface" : "border-warning/40 bg-warning/5"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={typeBadge.variant}>{typeBadge.label}</Badge>
                          {!note.isRead ? <Badge variant="primary">New</Badge> : null}
                          <time suppressHydrationWarning className="text-xs text-muted-foreground">
                            {new Date(note.createdAt).toLocaleString()}
                          </time>
                        </div>
                        <p className="text-sm font-medium text-foreground">{note.message}</p>
                      </div>

                      {!note.isRead ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={markingNotificationId === note.id}
                          onClick={() => void handleMarkNotificationRead(note.id)}
                          className="shrink-0"
                        >
                          <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {markingNotificationId === note.id ? "Saving..." : "Mark Read"}
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="active-tickets-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="active-tickets-heading"
            className="flex items-center gap-2 text-xl font-semibold text-foreground"
          >
            <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
            My Active Queue Tickets
          </h2>
          <span className="text-xs text-muted-foreground">
            {activeTickets.length} active {activeTickets.length === 1 ? "ticket" : "tickets"}
          </span>
        </div>

        {activeTickets.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              You do not currently hold an active ticket. Choose an active campus queue below to
              join.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2" aria-live="polite">
            {activeTickets.map((ticket) => {
              const statusBadge = getTicketStatusBadge(ticket.status);
              const isTwoAheadOrLess = ticket.status === "waiting" && ticket.studentsAhead <= 2;

              return (
                <Card
                  key={ticket.ticketId}
                  className={
                    ticket.status === "called"
                      ? "border-success/60 shadow-sm"
                      : isTwoAheadOrLess
                        ? "border-warning/60 shadow-sm"
                        : undefined
                  }
                >
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-xl">{ticket.queueName}</CardTitle>
                        <CardDescription className="mt-0.5 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {ticket.officeName}
                        </CardDescription>
                      </div>
                      <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface-muted p-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Your Ticket Number
                        </p>
                        <p className="font-mono text-3xl font-bold tracking-tight text-foreground">
                          {ticket.ticketCode}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Queue Status
                        </p>
                        <Badge
                          variant={ticket.queueIsActive ? "success" : "outline"}
                          className="mt-1"
                        >
                          {ticket.queueIsActive ? "Open" : "Paused / Closed"}
                        </Badge>
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div className="rounded-lg border border-border p-2.5">
                        <dt className="text-xs text-muted-foreground">Students Ahead</dt>
                        <dd className="mt-0.5 text-lg font-bold text-foreground">
                          {ticket.status === "called" ? 0 : ticket.studentsAhead}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-border p-2.5">
                        <dt className="text-xs text-muted-foreground">Total Waiting</dt>
                        <dd className="mt-0.5 text-lg font-bold text-foreground">
                          {ticket.totalWaiting}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-border p-2.5">
                        <dt className="text-xs text-muted-foreground">Now Serving</dt>
                        <dd className="mt-0.5 font-mono text-base font-bold text-foreground">
                          {ticket.currentlyServingCode ?? "None"}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-border p-2.5">
                        <dt className="text-xs text-muted-foreground">Est. Wait</dt>
                        <dd className="mt-0.5 text-sm font-medium text-muted-foreground">
                          Not available
                        </dd>
                      </div>
                    </dl>

                    <div
                      aria-label="Queue progress stages"
                      className="grid grid-cols-3 gap-2 pt-1 text-center text-xs"
                    >
                      <div className="rounded-md bg-primary/15 px-2 py-1.5 font-medium text-primary">
                        1. Joined
                      </div>
                      <div
                        className={`rounded-md px-2 py-1.5 font-medium ${
                          ticket.status === "called" || isTwoAheadOrLess
                            ? "bg-warning/20 text-foreground"
                            : "bg-surface-muted text-muted-foreground"
                        }`}
                      >
                        2. Two Ahead
                      </div>
                      <div
                        className={`rounded-md px-2 py-1.5 font-medium ${
                          ticket.status === "called"
                            ? "bg-success/20 text-success"
                            : "bg-surface-muted text-muted-foreground"
                        }`}
                      >
                        3. Called
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="available-queues-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="available-queues-heading"
            className="flex items-center gap-2 text-xl font-semibold text-foreground"
          >
            <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
            Available Campus Queues
          </h2>
          <span className="text-xs text-muted-foreground">
            {queues.length} open {queues.length === 1 ? "queue" : "queues"}
          </span>
        </div>

        {refreshing && queues.length === 0 ? (
          <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
            <div className="h-44 animate-pulse rounded-lg border border-border bg-surface-muted" />
            <div className="h-44 animate-pulse rounded-lg border border-border bg-surface-muted" />
          </div>
        ) : queues.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Clock className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                No active campus queues are open right now.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                This dashboard updates automatically when an administrator activates an office
                queue.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {queues.map((queue) => {
              const hasActiveTicketHere = Boolean(queue.myActiveTicket);
              const isJoining = joiningQueueId === queue.id;

              return (
                <Card
                  key={queue.id}
                  data-testid="student-queue-card"
                  className="flex flex-col justify-between"
                >
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-lg">{queue.name}</CardTitle>
                        <CardDescription className="mt-0.5 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {queue.officeName}
                        </CardDescription>
                      </div>
                      <Badge variant="success">Active</Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {queue.description ? (
                      <p className="text-sm text-muted-foreground">{queue.description}</p>
                    ) : null}

                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-lg border border-border bg-surface-muted p-2.5">
                        <dt className="text-xs text-muted-foreground">Currently Serving</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-foreground">
                          {queue.currentTicketCode ?? "None"}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted p-2.5">
                        <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          Total Waiting
                        </dt>
                        <dd className="mt-0.5 font-semibold text-foreground">
                          {queue.totalWaiting !== null ? queue.totalWaiting : "Not available"}
                        </dd>
                      </div>
                    </dl>

                    {hasActiveTicketHere && queue.myActiveTicket ? (
                      <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm">
                        <span className="font-medium text-primary">
                          Active Ticket: {queue.myActiveTicket.ticketCode}
                        </span>
                        <Badge variant="primary">{queue.myActiveTicket.status.toUpperCase()}</Badge>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        className="w-full"
                        disabled={isJoining}
                        onClick={() => void handleJoinQueue(queue)}
                      >
                        <Ticket className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {isJoining ? "Issuing ticket..." : "Join Queue"}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="recent-activity-heading">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle id="recent-activity-heading" className="flex items-center gap-2 text-lg">
                  <History className="h-5 w-5 text-primary" aria-hidden="true" />
                  Recent Ticket Activity
                </CardTitle>
                <CardDescription>
                  Your latest completed, skipped, and active ticket records from PostgreSQL.
                </CardDescription>
              </div>
              <Link href="/student/history" className={getButtonClassName("outline", "sm")}>
                View Full History
                <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {recentHistory.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface-muted p-4 text-sm text-muted-foreground">
                No recent ticket activity yet. Once you join a queue, your ticket outcomes appear
                here.
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {recentHistory.map((item) => {
                  const statusBadge = getTicketStatusBadge(item.status);
                  return (
                    <li
                      key={item.id}
                      className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-foreground">
                          {item.ticketCode}
                        </span>
                        <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                        <span className="text-foreground">{item.queueName}</span>
                        <span className="text-xs text-muted-foreground">({item.officeName})</span>
                      </div>
                      <time suppressHydrationWarning className="text-xs text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString()}
                      </time>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
