"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { VerificationListItem } from "@/services/verification.service";
import type { ApprovalStatus } from "@/types";

export type VerificationStatusFilter = ApprovalStatus | "all";

export const VERIFICATIONS_PAGE_SIZE = 20;
const MIN_REJECTION_REASON_LENGTH = 3;

interface VerificationPageResult {
  items: VerificationListItem[];
  total: number;
  page: number;
}

async function fetchVerificationPage(
  nextFilter: VerificationStatusFilter,
  nextPage: number
): Promise<{ data: VerificationPageResult | null; error: string | null }> {
  try {
    const url = `/api/v1/admin/registrations?status=${encodeURIComponent(nextFilter)}&page=${nextPage}&limit=${VERIFICATIONS_PAGE_SIZE}`;
    const response = await fetch(url);
    const payload = (await response.json()) as {
      success: boolean;
      message?: string;
      data?: VerificationPageResult;
    };
    if (!response.ok || !payload.success || !payload.data) {
      return { data: null, error: payload.message ?? "Unable to load student verifications." };
    }
    return { data: payload.data, error: null };
  } catch {
    return { data: null, error: "Network error while loading student verifications." };
  }
}

async function submitVerificationPost(
  url: string,
  fallbackError: string,
  networkError: string,
  body?: unknown
): Promise<string | null> {
  try {
    const init: RequestInit = { method: "POST" };
    if (body !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(body);
    }
    const response = await fetch(url, init);
    const payload = (await response.json()) as { success: boolean; message?: string };
    if (!response.ok || !payload.success) {
      return payload.message ?? fallbackError;
    }
    return null;
  } catch {
    return networkError;
  }
}

interface VerificationActionContext {
  filter: VerificationStatusFilter;
  page: number;
  loadRegistrations: (nextFilter: VerificationStatusFilter, nextPage: number) => Promise<void>;
  setErrorMessage: (msg: string | null) => void;
  setStatusMessage: (msg: string | null) => void;
  setActionUserId: (id: string | null) => void;
  setRejectingUserId: (id: string | null) => void;
  setRejectionReason: (reason: string) => void;
  refreshRouter: () => void;
}

async function runApproveAction(
  ctx: VerificationActionContext,
  studentUserId: string,
  studentName: string
): Promise<void> {
  ctx.setActionUserId(studentUserId);
  ctx.setErrorMessage(null);
  ctx.setStatusMessage(null);
  const err = await submitVerificationPost(
    `/api/v1/admin/registrations/${studentUserId}/approve`,
    "Unable to approve registration.",
    "Network error while approving registration."
  );
  ctx.setActionUserId(null);
  if (err) {
    ctx.setErrorMessage(err);
    return;
  }
  ctx.setStatusMessage(`Approved registration for ${studentName}.`);
  ctx.setRejectingUserId(null);
  await ctx.loadRegistrations(ctx.filter, ctx.page);
  ctx.refreshRouter();
}

async function runRejectAction(
  ctx: VerificationActionContext,
  studentUserId: string,
  studentName: string,
  rejectionReason: string
): Promise<void> {
  const trimmed = rejectionReason.trim();
  if (trimmed.length < MIN_REJECTION_REASON_LENGTH) {
    ctx.setErrorMessage("Please provide a rejection reason of at least 3 characters.");
    return;
  }
  ctx.setActionUserId(studentUserId);
  ctx.setErrorMessage(null);
  ctx.setStatusMessage(null);
  const err = await submitVerificationPost(
    `/api/v1/admin/registrations/${studentUserId}/reject`,
    "Unable to reject registration.",
    "Network error while rejecting registration.",
    { reason: trimmed }
  );
  ctx.setActionUserId(null);
  if (err) {
    ctx.setErrorMessage(err);
    return;
  }
  ctx.setStatusMessage(`Rejected registration for ${studentName}.`);
  ctx.setRejectingUserId(null);
  ctx.setRejectionReason("");
  await ctx.loadRegistrations(ctx.filter, ctx.page);
  ctx.refreshRouter();
}

export interface VerificationQueueState {
  filter: VerificationStatusFilter;
  items: VerificationListItem[];
  total: number;
  page: number;
  totalPages: number;
  loading: boolean;
  actionUserId: string | null;
  rejectingUserId: string | null;
  rejectionReason: string;
  errorMessage: string | null;
  statusMessage: string | null;
  loadRegistrations: (nextFilter: VerificationStatusFilter, nextPage: number) => Promise<void>;
  handleFilterChange: (nextFilter: VerificationStatusFilter) => void;
  handleApprove: (id: string, name: string) => Promise<void>;
  handleRejectSubmit: (
    e: React.FormEvent<HTMLFormElement>,
    id: string,
    name: string
  ) => Promise<void>;
  toggleRejectForm: (id: string, open: boolean) => void;
  setRejectionReason: (reason: string) => void;
}

function useVerificationListState(initialItems: VerificationListItem[], initialTotal: number) {
  const [filter, setFilter] = React.useState<VerificationStatusFilter>("pending");
  const [items, setItems] = React.useState<VerificationListItem[]>(initialItems);
  const [total, setTotal] = React.useState<number>(initialTotal);
  const [page, setPage] = React.useState<number>(1);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const loadRegistrations = React.useCallback(
    async (nextFilter: VerificationStatusFilter, nextPage: number) => {
      setLoading(true);
      setErrorMessage(null);
      const res = await fetchVerificationPage(nextFilter, nextPage);
      setLoading(false);
      if (res.error || !res.data) {
        setErrorMessage(res.error);
        return;
      }
      setItems(res.data.items);
      setTotal(res.data.total);
      setPage(res.data.page);
    },
    []
  );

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
    loadRegistrations,
  };
}

/**
 * Manages paginated Admin student verification records, filtering, approvals, and rejections.
 */
export function useVerificationQueue(
  initialItems: VerificationListItem[],
  initialTotal: number
): VerificationQueueState {
  const router = useRouter();
  const list = useVerificationListState(initialItems, initialTotal);
  const [actionUserId, setActionUserId] = React.useState<string | null>(null);
  const [rejectingUserId, setRejectingUserId] = React.useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState<string>("");

  const ctx: VerificationActionContext = {
    filter: list.filter,
    page: list.page,
    loadRegistrations: list.loadRegistrations,
    setErrorMessage: list.setErrorMessage,
    setStatusMessage: list.setStatusMessage,
    setActionUserId,
    setRejectingUserId,
    setRejectionReason,
    refreshRouter: () => router.refresh(),
  };

  return {
    ...list,
    totalPages: Math.max(1, Math.ceil(list.total / VERIFICATIONS_PAGE_SIZE)),
    actionUserId,
    rejectingUserId,
    rejectionReason,
    handleFilterChange: (nextFilter) => {
      list.setFilter(nextFilter);
      setRejectingUserId(null);
      setRejectionReason("");
      list.setStatusMessage(null);
      void list.loadRegistrations(nextFilter, 1);
    },
    handleApprove: (id, name) => runApproveAction(ctx, id, name),
    handleRejectSubmit: (e, id, name) => {
      e.preventDefault();
      return runRejectAction(ctx, id, name, rejectionReason);
    },
    toggleRejectForm: (id, open) => {
      setRejectingUserId(open ? id : null);
      setRejectionReason("");
      list.setErrorMessage(null);
    },
    setRejectionReason,
  };
}
