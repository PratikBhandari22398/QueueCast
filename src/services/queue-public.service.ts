import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/db/supabase-admin";
import { hasSupabaseAdminSecret } from "@/lib/env/server";

export interface PublicLiveQueueItem {
  id: string;
  name: string;
  officeName: string;
  description: string | null;
  ticketPrefix: string;
  isActive: boolean;
  currentTicketCode: string | null;
  waitingCount: number;
}

export interface PublicLiveQueueBoard {
  configured: boolean;
  queues: PublicLiveQueueItem[];
  activeCount: number;
  pausedCount: number;
  totalWaiting: number;
}

const EMPTY_BOARD = (configured: boolean): PublicLiveQueueBoard => ({
  configured,
  queues: [],
  activeCount: 0,
  pausedCount: 0,
  totalWaiting: 0,
});

/**
 * Fetches anonymized, non-PII live campus queue metrics for public visibility and judges.
 * Never returns student names, emails, or student IDs; requires a server service-role secret.
 */
export async function getPublicLiveQueueBoard(): Promise<PublicLiveQueueBoard> {
  if (!hasSupabaseAdminSecret()) {
    return EMPTY_BOARD(false);
  }

  try {
    const admin = createSupabaseServiceRoleClient();
    const [queuesRes, waitingRes] = await Promise.all([
      admin
        .from("queues")
        .select("id, name, office_name, description, ticket_prefix, is_active, current_ticket_code")
        .order("is_active", { ascending: false })
        .order("name", { ascending: true }),
      admin.from("queue_tickets").select("queue_id").eq("status", "waiting"),
    ]);

    if (queuesRes.error || waitingRes.error || !queuesRes.data) {
      return EMPTY_BOARD(true);
    }

    const waitingByQueue = new Map<string, number>();
    for (const row of waitingRes.data ?? []) {
      waitingByQueue.set(row.queue_id, (waitingByQueue.get(row.queue_id) ?? 0) + 1);
    }

    const queues: PublicLiveQueueItem[] = queuesRes.data.map((q) => ({
      id: q.id,
      name: q.name,
      officeName: q.office_name,
      description: q.description,
      ticketPrefix: q.ticket_prefix,
      isActive: q.is_active,
      currentTicketCode: q.current_ticket_code,
      waitingCount: waitingByQueue.get(q.id) ?? 0,
    }));

    const activeCount = queues.filter((q) => q.isActive).length;
    const totalWaiting = queues.reduce((sum, q) => sum + q.waitingCount, 0);

    return {
      configured: true,
      queues,
      activeCount,
      pausedCount: queues.length - activeCount,
      totalWaiting,
    };
  } catch {
    return EMPTY_BOARD(true);
  }
}
