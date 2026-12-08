import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { AppError } from "@/lib/errors/app-error";
import type { NotificationType } from "@/types";

export interface UserNotificationItem {
  id: string;
  ticketId: string;
  queueId: string;
  queueName: string | null;
  ticketCode: string | null;
  type: NotificationType;
  message: string;
  isRead: boolean;
  createdAt: string;
}

async function hydrateNotificationMetadata(
  rows: Array<{
    id: string;
    ticket_id: string;
    queue_id: string;
    type: NotificationType;
    message: string;
    is_read: boolean;
    created_at: string;
  }>
): Promise<UserNotificationItem[]> {
  if (rows.length === 0) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const queueIds = Array.from(new Set(rows.map((r) => r.queue_id)));
  const ticketIds = Array.from(new Set(rows.map((r) => r.ticket_id)));

  const [queuesRes, ticketsRes] = await Promise.all([
    supabase.from("queues").select("id, name").in("id", queueIds),
    supabase.from("queue_tickets").select("id, ticket_code").in("id", ticketIds),
  ]);

  const queueMap = new Map((queuesRes.data ?? []).map((q) => [q.id, q.name]));
  const ticketMap = new Map((ticketsRes.data ?? []).map((t) => [t.id, t.ticket_code]));

  return rows.map((row) => ({
    id: row.id,
    ticketId: row.ticket_id,
    queueId: row.queue_id,
    queueName: queueMap.get(row.queue_id) ?? null,
    ticketCode: ticketMap.get(row.ticket_id) ?? null,
    type: row.type,
    message: row.message,
    isRead: row.is_read,
    createdAt: row.created_at,
  }));
}

export async function listUserNotifications(
  userId: string,
  unreadOnly = false,
  page = 1,
  limit = 20
): Promise<{
  items: UserNotificationItem[];
  total: number;
  unreadCount: number;
  page: number;
  limit: number;
}> {
  const supabase = await createSupabaseServerClient();
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const from = (safePage - 1) * safeLimit;
  const to = from + safeLimit - 1;

  let query = supabase
    .from("notifications")
    .select("id, ticket_id, queue_id, type, message, is_read, created_at", { count: "exact" })
    .eq("user_id", userId);

  if (unreadOnly) {
    query = query.eq("is_read", false);
  }

  const orderedQuery = query.order("created_at", { ascending: false }).range(from, to);

  const [listRes, unreadRes] = await Promise.all([
    orderedQuery,
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false),
  ]);

  if (listRes.error) {
    throw new AppError("Failed to load notifications.", 500, "INTERNAL_ERROR");
  }

  const items = await hydrateNotificationMetadata(listRes.data ?? []);

  return {
    items,
    total: listRes.count ?? items.length,
    unreadCount: unreadRes.count ?? items.filter((i) => !i.isRead).length,
    page: safePage,
    limit: safeLimit,
  };
}

export async function markNotificationAsRead(params: {
  userId: string;
  notificationId: string;
}): Promise<UserNotificationItem> {
  const supabase = await createSupabaseServerClient();

  const { data: updated, error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", params.notificationId)
    .eq("user_id", params.userId)
    .select("id, ticket_id, queue_id, type, message, is_read, created_at")
    .maybeSingle();

  if (error) {
    throw new AppError("Unable to mark notification as read.", 500, "INTERNAL_ERROR");
  }

  if (!updated) {
    throw new AppError("Notification not found.", 404, "NOT_FOUND");
  }

  const [firstHydrated] = await hydrateNotificationMetadata([updated]);
  if (!firstHydrated) {
    throw new AppError("Notification not found after update.", 404, "NOT_FOUND");
  }
  return firstHydrated;
}

export async function markAllNotificationsAsRead(
  userId: string
): Promise<{ updatedCount: number }> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false)
    .select("id");

  if (error) {
    throw new AppError("Unable to mark notifications as read.", 500, "INTERNAL_ERROR");
  }

  return { updatedCount: (data ?? []).length };
}
