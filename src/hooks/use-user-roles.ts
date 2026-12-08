"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { AdminUserListItem } from "@/services/user-admin.service";
import type { UserRole } from "@/types";

export type RoleFilter = UserRole | "all";

export const USERS_PAGE_SIZE = 20;

interface UserPagePayload {
  items: AdminUserListItem[];
  total: number;
  page: number;
}

async function fetchUsersPage(
  nextFilter: RoleFilter,
  nextPage: number
): Promise<{ data: UserPagePayload | null; error: string | null }> {
  try {
    const url = `/api/v1/admin/users?role=${encodeURIComponent(nextFilter)}&page=${nextPage}&limit=${USERS_PAGE_SIZE}`;
    const response = await fetch(url);
    const payload = (await response.json()) as {
      success: boolean;
      message?: string;
      data?: UserPagePayload;
    };
    if (!response.ok || !payload.success || !payload.data) {
      return { data: null, error: payload.message ?? "Unable to load users." };
    }
    return { data: payload.data, error: null };
  } catch {
    return { data: null, error: "Network error while loading user directory." };
  }
}

async function patchUserRole(
  userId: string,
  nextRole: "student" | "staff"
): Promise<string | null> {
  try {
    const response = await fetch(`/api/v1/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const payload = (await response.json()) as { success: boolean; message?: string };
    if (!response.ok || !payload.success) {
      return payload.message ?? "Unable to update user role.";
    }
    return null;
  } catch {
    return "Network error while updating user role.";
  }
}

export interface UserRolesState {
  filter: RoleFilter;
  items: AdminUserListItem[];
  total: number;
  page: number;
  totalPages: number;
  loading: boolean;
  busyUserId: string | null;
  errorMessage: string | null;
  statusMessage: string | null;
  loadUsers: (nextFilter: RoleFilter, nextPage: number) => Promise<void>;
  handleTabChange: (role: RoleFilter) => void;
  handleRoleChange: (user: AdminUserListItem, nextRole: "student" | "staff") => Promise<void>;
}

function useUsersDirectoryState(initialItems: AdminUserListItem[], initialTotal: number) {
  const [filter, setFilter] = React.useState<RoleFilter>("all");
  const [items, setItems] = React.useState<AdminUserListItem[]>(initialItems);
  const [total, setTotal] = React.useState<number>(initialTotal);
  const [page, setPage] = React.useState<number>(1);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const loadUsers = React.useCallback(async (nextFilter: RoleFilter, nextPage: number) => {
    setLoading(true);
    setErrorMessage(null);
    const res = await fetchUsersPage(nextFilter, nextPage);
    setLoading(false);
    if (res.error || !res.data) {
      setErrorMessage(res.error);
      return;
    }
    setItems(res.data.items);
    setTotal(res.data.total);
    setPage(res.data.page);
  }, []);

  return {
    filter,
    setFilter,
    items,
    total,
    page,
    loading,
    errorMessage,
    setErrorMessage,
    statusMessage,
    setStatusMessage,
    loadUsers,
  };
}

/**
 * Coordinates Admin user directory filtering, pagination, and Student/Staff role updates.
 */
export function useUserRoles(
  initialItems: AdminUserListItem[],
  initialTotal: number
): UserRolesState {
  const router = useRouter();
  const directory = useUsersDirectoryState(initialItems, initialTotal);
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);

  async function handleRoleChange(
    user: AdminUserListItem,
    nextRole: "student" | "staff"
  ): Promise<void> {
    setBusyUserId(user.id);
    directory.setErrorMessage(null);
    directory.setStatusMessage(null);
    const err = await patchUserRole(user.id, nextRole);
    setBusyUserId(null);
    if (err) {
      directory.setErrorMessage(err);
      return;
    }
    directory.setStatusMessage(
      `Updated ${user.fullName} to ${nextRole === "staff" ? "Office Staff" : "Student"}.`
    );
    await directory.loadUsers(directory.filter, directory.page);
    router.refresh();
  }

  return {
    ...directory,
    totalPages: Math.max(1, Math.ceil(directory.total / USERS_PAGE_SIZE)),
    busyUserId,
    handleTabChange: (role) => {
      directory.setFilter(role);
      void directory.loadUsers(role, 1);
    },
    handleRoleChange,
  };
}
