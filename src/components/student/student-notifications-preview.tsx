"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Bell, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { UserNotificationItem } from "@/services/notification.service";
import type { NotificationType } from "@/types";

const NOTIFICATION_BADGE_MAP: Record<
  NotificationType,
  { label: string; variant: "warning" | "success" | "danger" | "outline" }
> = {
  two_ahead: { label: "2 Ahead Alert", variant: "warning" },
  called: { label: "Turn Called", variant: "success" },
  skipped: { label: "Skipped", variant: "danger" },
  completed: { label: "Completed", variant: "outline" },
};

function NotificationPreviewRow({
  note,
  marking,
  onMarkRead,
}: {
  note: UserNotificationItem;
  marking: boolean;
  onMarkRead: (id: string) => void;
}): React.ReactElement {
  const badge = NOTIFICATION_BADGE_MAP[note.type];
  const rowTone = note.isRead ? "border-border bg-surface" : "border-warning/40 bg-warning/5";

  return (
    <li
      className={`flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between ${rowTone}`}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={badge.variant}>{badge.label}</Badge>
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
          disabled={marking}
          onClick={() => onMarkRead(note.id)}
          className="shrink-0"
        >
          <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {marking ? "Saving..." : "Mark Read"}
        </Button>
      ) : null}
    </li>
  );
}

interface StudentNotificationsPreviewProps {
  notifications: UserNotificationItem[];
  unreadCount: number;
  markingNotificationId: string | null;
  onMarkRead: (notificationId: string) => void;
}

function NotificationsPreviewHeader({ unreadCount }: { unreadCount: number }): React.ReactElement {
  return (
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
        Real-time alerts when two waiting students remain ahead of you or when your ticket status
        changes.
      </CardDescription>
    </CardHeader>
  );
}

/**
 * Summarizes real-time turn alerts directly inside the Student dashboard.
 */
export function StudentNotificationsPreview({
  notifications,
  unreadCount,
  markingNotificationId,
  onMarkRead,
}: StudentNotificationsPreviewProps): React.ReactElement {
  return (
    <section aria-labelledby="notifications-heading">
      <Card>
        <NotificationsPreviewHeader unreadCount={unreadCount} />
        <CardContent>
          {notifications.length === 0 ? (
            <p className="rounded-lg border border-border bg-surface-muted p-4 text-sm text-muted-foreground">
              No notifications yet. You will be alerted automatically when two waiting students
              remain ahead of your ticket.
            </p>
          ) : (
            <ul className="space-y-2.5" aria-live="polite">
              {notifications.map((note) => (
                <NotificationPreviewRow
                  key={note.id}
                  note={note}
                  marking={markingNotificationId === note.id}
                  onMarkRead={onMarkRead}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
