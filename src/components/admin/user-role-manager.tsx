"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, RefreshCw, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdminUserListItem } from "@/services/user-admin.service";
import type { UserRole } from "@/types";

type RoleFilter = UserRole | "all";

interface UserRoleManagerProps {
  currentAdminId: string;
  initialItems: AdminUserListItem[];
  initialTotal: number;
}

const ROLE_TABS: Array<{ value: RoleFilter; label: string }> = [
  { value: "all", label: "All Users" },
  { value: "staff", label: "Office Staff" },
  { value: "student", label: "Students" },
  { value: "admin", label: "Admins" },
];

export function UserRoleManager({
  currentAdminId,
  initialItems,
  initialTotal,
}: UserRoleManagerProps) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<RoleFilter>("all");
  const [items, setItems] = React.useState<AdminUserListItem[]>(initialItems);
  const [total, setTotal] = React.useState<number>(initialTotal);
  const [page, setPage] = React.useState<number>(1);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const loadUsers = React.useCallback(async (nextFilter: RoleFilter, nextPage: number) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetch(
        `/api/v1/admin/users?role=${encodeURIComponent(nextFilter)}&page=${nextPage}&limit=20`
      );
      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { items: AdminUserListItem[]; total: number; page: number };
      };
      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(payload.message ?? "Unable to load users.");
        setLoading(false);
        return;
      }
      setItems(payload.data.items);
      setTotal(payload.data.total);
      setPage(payload.data.page);
      setLoading(false);
    } catch {
      setErrorMessage("Network error while loading user directory.");
      setLoading(false);
    }
  }, []);

  async function handleRoleChange(user: AdminUserListItem, nextRole: "student" | "staff") {
    setBusyUserId(user.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/v1/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const payload = (await response.json()) as { success: boolean; message?: string };
      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to update user role.");
        setBusyUserId(null);
        return;
      }
      setStatusMessage(
        `Updated ${user.fullName} to ${nextRole === "staff" ? "Office Staff" : "Student"}.`
      );
      setBusyUserId(null);
      await loadUsers(filter, page);
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating user role.");
      setBusyUserId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-primary" aria-hidden="true" />
              Staff & User Role Onboarding
            </CardTitle>
            <CardDescription>
              Promote verified accounts to Office Staff so they can be assigned to campus queues.
              Administrator roles and self-modifications are blocked here for security.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadUsers(filter, page)}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3" role="tablist">
          {ROLE_TABS.map((tab) => (
            <Button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={filter === tab.value}
              variant={filter === tab.value ? "primary" : "outline"}
              size="sm"
              disabled={loading}
              onClick={() => {
                setFilter(tab.value);
                void loadUsers(tab.value, 1);
              }}
            >
              {tab.label}
            </Button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">{total} accounts</span>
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

        {statusMessage ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-16 animate-pulse rounded-lg border border-border bg-surface-muted" />
            <div className="h-16 animate-pulse rounded-lg border border-border bg-surface-muted" />
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface-muted p-6 text-center text-sm text-muted-foreground">
            No user accounts match this role filter.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((account) => {
              const isSelf = account.id === currentAdminId;
              const isAdminAccount = account.role === "admin";
              const isBusy = busyUserId === account.id;

              return (
                <li
                  key={account.id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{account.fullName}</span>
                      <Badge
                        variant={
                          account.role === "admin"
                            ? "danger"
                            : account.role === "staff"
                              ? "primary"
                              : "outline"
                        }
                      >
                        {account.role.toUpperCase()}
                      </Badge>
                      {account.role === "student" ? (
                        <Badge
                          variant={
                            account.approvalStatus === "approved"
                              ? "success"
                              : account.approvalStatus === "rejected"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {account.approvalStatus}
                        </Badge>
                      ) : null}
                      {isSelf ? <Badge variant="default">You</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{account.collegeEmail}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isAdminAccount || isSelf ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                        Protected Role
                      </span>
                    ) : account.role === "student" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleRoleChange(account, "staff")}
                      >
                        {isBusy ? "Updating..." : "Promote to Office Staff"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleRoleChange(account, "student")}
                      >
                        {isBusy ? "Updating..." : "Revert to Student"}
                      </Button>
                    )}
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
                onClick={() => void loadUsers(filter, page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading || page >= totalPages}
                onClick={() => void loadUsers(filter, page + 1)}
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
