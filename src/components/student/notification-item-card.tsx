"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { UserNotificationItem } from "@/services/notification.service";
import type { NotificationType } from "@/types";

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

export interface NotificationItemCardProps {
  item: UserNotificationItem;
  busy: boolean;
  disabled: boolean;
  onMarkRead: (notificationId: string) => void;
}

/**
 * Renders a single student turn notification item with accessible read controls.
 */
export function NotificationItemCard({
  item,
  busy,
  disabled,
  onMarkRead,
}: NotificationItemCardProps) {
  const badge = getTypeBadge(item.type);
  const destinationHref = item.type === "completed" ? "/student/history" : "/student";

  return (
    <li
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
              <span className="text-xs text-muted-foreground">• {item.queueName}</span>
            ) : null}
          </div>

          <p className="text-sm font-medium text-foreground">{item.message}</p>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <time suppressHydrationWarning>{new Date(item.createdAt).toLocaleString()}</time>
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
            disabled={disabled}
            onClick={() => onMarkRead(item.id)}
            className="shrink-0"
          >
            <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {busy ? "Saving..." : "Mark Read"}
          </Button>
        ) : null}
      </div>
    </li>
  );
}
