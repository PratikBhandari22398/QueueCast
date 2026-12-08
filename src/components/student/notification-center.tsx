"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Bell, Check, CheckCheck, Radio, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useStudentQueueRealtime } from "@/hooks/use-student-queue-realtime";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";
import type { UserNotificationItem } from "@/services/notification.service";
import type { NotificationType } from "@/types";

interface NotificationCenterProps {
  studentId: string;
  initialItems: UserNotificationItem[];
  initialTotal: number;
  initialUnreadCount: number;
  pageSize?: number;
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

function getTypeBadge(type: NotificationType): {
  label: string;
  variant: "warning" | "success" | "danger" | "outline";
} {
  switch (type) {
    case "two_ahead":
      return { label: "Two Ahead Alert", variant: "warning" };
    case "called":
      return { label: "Turn Called", variant: "success" };
    case "skipped":
      return { label: "Skipped / No-Show", variant: "danger" };
    case "completed":
      return { label: "Completed", variant: "outline" };
  }
}

export function NotificationCenter({
  studentId,
  initialItems,
  initialTotal,
  initialUnreadCount,
  pageSize = 15,
}: NotificationCenterProps) {
  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [items, setItems] = React.useState<UserNotificationItem[]>(initialItems);
  const [total, setTotal] = React.useState<number>(initialTotal);
  const [unreadCount, setUnreadCount] = React.useState<number>(initialUnreadCount);
  const [page, setPage] = React.useState<number>(1);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [markingAll, setMarkingAll] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadNotifications = React.useCallback(
    async (nextUnreadOnly: boolean, nextPage: number) => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch(
          `/api/v1/notifications?unread=${nextUnreadOnly ? "true" : "false"}&page=${nextPage}&limit=${pageSize}`
        );
        const payload = (await response.json()) as {
          success: boolean;
          message?: string;
          data?: {
            items: UserNotificationItem[];
            total: number;
            unreadCount: number;
            page: number;
          };
        };

        if (!response.ok || !payload.success || !payload.data) {
          setErrorMessage(payload.message ?? "Unable to load notifications.");
          setLoading(false);
          return;
        }

        setItems(payload.data.items);
        setTotal(payload.data.total);
        setUnreadCount(payload.data.unreadCount);
        setPage(payload.data.page);
        setLoading(false);
      } catch {
        setErrorMessage("Network error while loading notifications.");
        setLoading(false);
      }
    },
    [pageSize]
  );

  const connectionState = useStudentQueueRealtime(studentId, true, () => {
    void loadNotifications(unreadOnly, page);
  });

  async function handleMarkRead(notificationId: string) {
    setBusyId(notificationId);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/v1/notifications/${notificationId}/read`, {
        method: "PATCH",
      });
      const payload = (await response.json()) as { success: boolean; message?: string };
      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to mark notification as read.");
        setBusyId(null);
        return;
      }
      setBusyId(null);
      await loadNotifications(unreadOnly, page);
    } catch {
      setErrorMessage("Network error while marking notification as read.");
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/v1/notifications/read-all", {
        method: "POST",
      });
      const payload = (await response.json()) as { success: boolean; message?: string };
      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to mark all notifications as read.");
        setMarkingAll(false);
        return;
      }
      setMarkingAll(false);
      await loadNotifications(unreadOnly, 1);
    } catch {
      setErrorMessage("Network error while marking notifications as read.");
      setMarkingAll(false);
    }
  }

  const connectionBadge = getConnectionBadge(connectionState);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">Realtime Alerts</span>
          <Badge variant={connectionBadge.variant}>{connectionBadge.label}</Badge>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadNotifications(unreadOnly, page)}
          disabled={loading}
        >
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Bell className="h-5 w-5 text-primary" aria-hidden="true" />
                Notification Center
                {unreadCount > 0 ? <Badge variant="warning">{unreadCount} unread</Badge> : null}
              </CardTitle>
              <CardDescription>
                Persisted alerts for two-ahead turns, counter calls, completed requests, and skipped
                turns.
              </CardDescription>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={unreadCount === 0 || markingAll || loading}
              onClick={() => void handleMarkAllRead()}
            >
              <CheckCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {markingAll ? "Marking all..." : "Mark All Read"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3" role="tablist">
            <Button
              type="button"
              role="tab"
              aria-selected={!unreadOnly}
              variant={!unreadOnly ? "primary" : "outline"}
              size="sm"
              disabled={loading}
              onClick={() => {
                setUnreadOnly(false);
                void loadNotifications(false, 1);
              }}
            >
              All Notifications
            </Button>
            <Button
              type="button"
              role="tab"
              aria-selected={unreadOnly}
              variant={unreadOnly ? "primary" : "outline"}
              size="sm"
              disabled={loading}
              onClick={() => {
                setUnreadOnly(true);
                void loadNotifications(true, 1);
              }}
            >
              Unread ({unreadCount})
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-20 animate-pulse rounded-lg border border-border bg-surface-muted" />
              <div className="h-20 animate-pulse rounded-lg border border-border bg-surface-muted" />
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface-muted p-8 text-center text-sm text-muted-foreground">
              <Bell className="mx-auto mb-2 h-6 w-6" aria-hidden="true" />
              <p className="font-medium text-foreground">
                {unreadOnly ? "You have no unread notifications." : "No notifications yet."}
              </p>
              <p className="mt-1 text-xs">
                QueueCast saves turn alerts automatically when two waiting students remain ahead of
                your ticket.
              </p>
            </div>
          ) : (
            <ul className="space-y-3" aria-live="polite">
              {items.map((item) => {
                const badge = getTypeBadge(item.type);
                const destinationHref = item.type === "completed" ? "/student/history" : "/student";

                return (
                  <li
                    key={item.id}
                    className={`rounded-lg border p-4 ${
                      item.isRead ? "border-border bg-surface" : "border-warning/40 bg-warning/5"
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          {!item.isRead ? <Badge variant="primary">Unread</Badge> : null}
                          {item.ticketCode ? (
                            <span className="font-mono text-xs font-semibold text-foreground">
                              {item.ticketCode}
                            </span>
                          ) : null}
                          {item.queueName ? (
                            <span className="text-xs text-muted-foreground">
                              • {item.queueName}
                            </span>
                          ) : null}
                        </div>

                        <p className="text-sm font-medium text-foreground">{item.message}</p>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                          <time suppressHydrationWarning>
                            {new Date(item.createdAt).toLocaleString()}
                          </time>
                          <Link
                            href={destinationHref}
                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                          >
                            {item.type === "completed" ? "View Ticket History" : "View Live Queue"}
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>

                      {!item.isRead ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === item.id || markingAll}
                          onClick={() => void handleMarkRead(item.id)}
                          className="shrink-0"
                        >
                          <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {busyId === item.id ? "Saving..." : "Mark Read"}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
              <span className="text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || page <= 1}
                  onClick={() => void loadNotifications(unreadOnly, page - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || page >= totalPages}
                  onClick={() => void loadNotifications(unreadOnly, page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
