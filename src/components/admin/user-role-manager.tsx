"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, RefreshCw, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { useUserRoles, type RoleFilter } from "@/hooks/use-user-roles";
import type { AdminUserListItem } from "@/services/user-admin.service";
import type { UserRole } from "@/types";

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

function getRoleBadgeVariant(role: UserRole): "danger" | "primary" | "outline" {
  if (role === "admin") {
    return "danger";
  }
  return role === "staff" ? "primary" : "outline";
}

function getApprovalBadgeVariant(
  status: AdminUserListItem["approvalStatus"]
): "success" | "danger" | "warning" {
  if (status === "approved") {
    return "success";
  }
  return status === "rejected" ? "danger" : "warning";
}

function RoleActionControl({
  account,
  isSelf,
  isBusy,
  onRoleChange,
}: {
  account: AdminUserListItem;
  isSelf: boolean;
  isBusy: boolean;
  onRoleChange: (user: AdminUserListItem, nextRole: "student" | "staff") => void;
}): React.ReactElement {
  if (account.role === "admin" || isSelf) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Shield className="h-3.5 w-3.5" aria-hidden="true" />
        Protected Role
      </span>
    );
  }
  const targetRole = account.role === "student" ? "staff" : "student";
  const idleLabel = account.role === "student" ? "Promote to Office Staff" : "Revert to Student";
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isBusy}
      onClick={() => onRoleChange(account, targetRole)}
    >
      {isBusy ? "Updating..." : idleLabel}
    </Button>
  );
}

function UserAccountRow({
  account,
  isSelf,
  isBusy,
  onRoleChange,
}: {
  account: AdminUserListItem;
  isSelf: boolean;
  isBusy: boolean;
  onRoleChange: (user: AdminUserListItem, nextRole: "student" | "staff") => void;
}): React.ReactElement {
  return (
    <li className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-foreground">{account.fullName}</span>
          <Badge variant={getRoleBadgeVariant(account.role)}>{account.role.toUpperCase()}</Badge>
          {account.role === "student" ? (
            <Badge variant={getApprovalBadgeVariant(account.approvalStatus)}>
              {account.approvalStatus}
            </Badge>
          ) : null}
          {isSelf ? <Badge variant="default">You</Badge> : null}
        </div>
        <p className="text-xs text-muted-foreground">{account.collegeEmail}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <RoleActionControl
          account={account}
          isSelf={isSelf}
          isBusy={isBusy}
          onRoleChange={onRoleChange}
        />
      </div>
    </li>
  );
}

function UserRoleAlerts({
  errorMessage,
  statusMessage,
}: {
  errorMessage: string | null;
  statusMessage: string | null;
}): React.ReactElement {
  return (
    <>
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
    </>
  );
}

function UserDirectoryBody({
  loading,
  items,
  currentAdminId,
  busyUserId,
  onRoleChange,
}: {
  loading: boolean;
  items: AdminUserListItem[];
  currentAdminId: string;
  busyUserId: string | null;
  onRoleChange: (user: AdminUserListItem, nextRole: "student" | "staff") => void;
}): React.ReactElement {
  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-16 animate-pulse rounded-lg border border-border bg-surface-muted" />
        <div className="h-16 animate-pulse rounded-lg border border-border bg-surface-muted" />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-surface-muted p-6 text-center text-sm text-muted-foreground">
        No user accounts match this role filter.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {items.map((account) => (
        <UserAccountRow
          key={account.id}
          account={account}
          isSelf={account.id === currentAdminId}
          isBusy={busyUserId === account.id}
          onRoleChange={onRoleChange}
        />
      ))}
    </ul>
  );
}

function UserRoleTabBar({
  filter,
  total,
  loading,
  onTabChange,
}: {
  filter: RoleFilter;
  total: number;
  loading: boolean;
  onTabChange: (role: RoleFilter) => void;
}): React.ReactElement {
  return (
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
          onClick={() => onTabChange(tab.value)}
        >
          {tab.label}
        </Button>
      ))}
      <span className="ml-auto text-xs text-muted-foreground">{total} accounts</span>
    </div>
  );
}

function UserDirectoryHeader({
  filter,
  total,
  loading,
  onRefresh,
  onTabChange,
}: {
  filter: RoleFilter;
  total: number;
  loading: boolean;
  onRefresh: () => void;
  onTabChange: (role: RoleFilter) => void;
}): React.ReactElement {
  return (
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
        <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={loading}>
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>
      <UserRoleTabBar filter={filter} total={total} loading={loading} onTabChange={onTabChange} />
    </CardHeader>
  );
}

/**
 * Administrator user directory enabling promotion of students to Office Staff counters.
 */
export function UserRoleManager({
  currentAdminId,
  initialItems,
  initialTotal,
}: UserRoleManagerProps): React.ReactElement {
  const state = useUserRoles(initialItems, initialTotal);

  return (
    <Card>
      <UserDirectoryHeader
        filter={state.filter}
        total={state.total}
        loading={state.loading}
        onRefresh={() => void state.loadUsers(state.filter, state.page)}
        onTabChange={state.handleTabChange}
      />
      <CardContent className="space-y-4">
        <UserRoleAlerts errorMessage={state.errorMessage} statusMessage={state.statusMessage} />
        <UserDirectoryBody
          loading={state.loading}
          items={state.items}
          currentAdminId={currentAdminId}
          busyUserId={state.busyUserId}
          onRoleChange={(user, nextRole) => void state.handleRoleChange(user, nextRole)}
        />
        <PaginationControls
          page={state.page}
          totalPages={state.totalPages}
          loading={state.loading}
          ariaLabel="User directory pagination"
          onPageChange={(nextPage) => void state.loadUsers(state.filter, nextPage)}
        />
      </CardContent>
    </Card>
  );
}
