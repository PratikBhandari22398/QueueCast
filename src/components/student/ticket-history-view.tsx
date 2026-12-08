"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, Clock, History, MapPin, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StudentTicketHistoryItem } from "@/services/ticket.service";
import type { TicketStatus } from "@/types";

type HistoryStatusFilter = "all" | TicketStatus;

interface TicketHistoryViewProps {
  initialItems: StudentTicketHistoryItem[];
  initialTotal: number;
  pageSize?: number;
}

const STATUS_TABS: Array<{ value: HistoryStatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "skipped", label: "Skipped / No-Show" },
  { value: "waiting", label: "Waiting" },
  { value: "called", label: "Called" },
];

function getStatusBadge(status: TicketStatus): {
  label: string;
  variant: "primary" | "success" | "danger" | "outline";
} {
  switch (status) {
    case "called":
      return { label: "CALLED", variant: "success" };
    case "waiting":
      return { label: "WAITING", variant: "primary" };
    case "completed":
      return { label: "COMPLETED", variant: "outline" };
    case "skipped":
      return { label: "SKIPPED / NO-SHOW", variant: "danger" };
  }
}

export function TicketHistoryView({
  initialItems,
  initialTotal,
  pageSize = 10,
}: TicketHistoryViewProps) {
  const [filter, setFilter] = React.useState<HistoryStatusFilter>("all");
  const [items, setItems] = React.useState<StudentTicketHistoryItem[]>(initialItems);
  const [total, setTotal] = React.useState<number>(initialTotal);
  const [page, setPage] = React.useState<number>(1);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadHistory = React.useCallback(
    async (nextFilter: HistoryStatusFilter, nextPage: number) => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch(
          `/api/v1/students/me/tickets?status=${encodeURIComponent(nextFilter)}&page=${nextPage}&limit=${pageSize}`
        );
        const payload = (await response.json()) as {
          success: boolean;
          message?: string;
          data?: { items: StudentTicketHistoryItem[]; total: number; page: number };
        };

        if (!response.ok || !payload.success || !payload.data) {
          setErrorMessage(payload.message ?? "Unable to load ticket history.");
          setLoading(false);
          return;
        }

        setItems(payload.data.items);
        setTotal(payload.data.total);
        setPage(payload.data.page);
        setLoading(false);
      } catch {
        setErrorMessage("Network error while loading ticket history.");
        setLoading(false);
      }
    },
    [pageSize]
  );

  function handleFilterChange(nextFilter: HistoryStatusFilter) {
    setFilter(nextFilter);
    void loadHistory(nextFilter, 1);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <History className="h-5 w-5 text-primary" aria-hidden="true" />
              Your Queue Ticket History
            </CardTitle>
            <CardDescription>
              Persisted record of your past and current administrative queue tickets.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadHistory(filter, page)}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>

        <div
          className="flex flex-wrap items-center gap-2 pt-3"
          role="tablist"
          aria-label="Filter ticket history by status"
        >
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={filter === tab.value}
              variant={filter === tab.value ? "primary" : "outline"}
              size="sm"
              onClick={() => handleFilterChange(tab.value)}
              disabled={loading}
            >
              {tab.label}
            </Button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            {total} {total === 1 ? "ticket" : "tickets"}
          </span>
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
          <div className="rounded-lg border border-border bg-surface-muted p-8 text-center">
            <Clock className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">
              No {filter === "all" ? "" : `${filter} `}tickets found in your history.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Tickets issued when you join campus office queues will appear here.
            </p>
            <div className="mt-4">
              <Link href="/student" className={getButtonClassName("outline", "sm")}>
                Go to Queues & Tickets
              </Link>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((ticket) => {
              const badge = getStatusBadge(ticket.status);
              return (
                <li key={ticket.id} className="rounded-lg border border-border bg-surface p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-bold text-foreground">
                          {ticket.ticketCode}
                        </span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="text-sm font-medium text-foreground">{ticket.queueName}</p>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {ticket.officeName}
                      </p>
                    </div>

                    <dl className="space-y-1 text-xs text-muted-foreground sm:text-right">
                      <div>
                        <dt className="inline">Joined: </dt>
                        <dd suppressHydrationWarning className="inline text-foreground">
                          {new Date(ticket.createdAt).toLocaleString()}
                        </dd>
                      </div>
                      {ticket.calledAt ? (
                        <div>
                          <dt className="inline">Called: </dt>
                          <dd suppressHydrationWarning className="inline text-foreground">
                            {new Date(ticket.calledAt).toLocaleString()}
                          </dd>
                        </div>
                      ) : null}
                      {ticket.completedAt ? (
                        <div>
                          <dt className="inline">Completed: </dt>
                          <dd suppressHydrationWarning className="inline font-medium text-success">
                            {new Date(ticket.completedAt).toLocaleString()}
                          </dd>
                        </div>
                      ) : null}
                      {ticket.skippedAt ? (
                        <div>
                          <dt className="inline">Skipped (No-Show): </dt>
                          <dd suppressHydrationWarning className="inline font-medium text-danger">
                            {new Date(ticket.skippedAt).toLocaleString()}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>

                  {ticket.status === "skipped" ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-muted px-3 py-2 text-xs text-muted-foreground">
                      <span>
                        Turn was missed. You can rejoin the active queue with a new ticket if the
                        office is open.
                      </span>
                      <Link href="/student" className="font-medium text-primary hover:underline">
                        Open Queue Dashboard
                      </Link>
                    </div>
                  ) : null}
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
                onClick={() => void loadHistory(filter, page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading || page >= totalPages}
                onClick={() => void loadHistory(filter, page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
