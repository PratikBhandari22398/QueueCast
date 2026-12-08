"use client";

import * as React from "react";
import { Bell, CheckCheck, Radio, RefreshCw } from "lucide-react";
import { NotificationItemCard } from "@/components/student/notification-item-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { RealtimeBadge } from "@/components/ui/realtime-badge";
import { StatusAlert } from "@/components/ui/status-alert";
import { useStudentQueueRealtime } from "@/hooks/use-student-queue-realtime";
import type { UserNotificationItem } from "@/services/notification.service";

interface NotificationCenterProps {
  studentId: string;
  initialItems: UserNotificationItem[];
  initialTotal: number;
  initialUnreadCount: number;
  pageSize?: number;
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

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">Realtime Alerts</span>
          <RealtimeBadge status={connectionState} />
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
          <StatusAlert variant="error" message={errorMessage} />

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
              {items.map((item) => (
                <NotificationItemCard
                  key={item.id}
                  item={item}
                  busy={busyId === item.id}
                  disabled={busyId === item.id || markingAll}
                  onMarkRead={(id) => void handleMarkRead(id)}
                />
              ))}
            </ul>
          )}

          <PaginationControls
            page={page}
            totalPages={totalPages}
            loading={loading}
            ariaLabel="Notifications pagination"
            onPageChange={(nextPage) => void loadNotifications(unreadOnly, nextPage)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
