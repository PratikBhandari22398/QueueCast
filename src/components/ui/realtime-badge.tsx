import * as React from "react";
import { Radio, WifiOff } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import type { RealtimeConnectionState } from "@/lib/realtime/queue-subscriptions";

interface ConnectionMeta {
  variant: BadgeVariant;
  label: string;
  offline: boolean;
}

const CONNECTION_META: Record<RealtimeConnectionState, ConnectionMeta> = {
  subscribed: { variant: "success", label: "Live Sync Active", offline: false },
  connecting: { variant: "outline", label: "Connecting Live...", offline: false },
  reconnecting: { variant: "warning", label: "Reconnecting...", offline: false },
  error: { variant: "danger", label: "Live Sync Offline", offline: true },
};

export interface RealtimeBadgeProps {
  status: RealtimeConnectionState;
  customLabels?: Partial<Record<RealtimeConnectionState, string>>;
}

/**
 * Shared realtime connection indicator pairing color-independent text labels with an icon.
 */
export function RealtimeBadge({ status, customLabels }: RealtimeBadgeProps) {
  const meta = CONNECTION_META[status];
  const label = customLabels?.[status] ?? meta.label;
  const Icon = meta.offline ? WifiOff : Radio;

  return (
    <Badge variant={meta.variant} className="gap-1.5">
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
