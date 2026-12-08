import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/db/supabase-admin";
import { hasSupabaseAdminSecret } from "@/lib/env/server";
import type { Json } from "@/types/database";

export interface AuditEventInput {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, Json | undefined>;
}

function sanitizeMetadata(metadata?: Record<string, Json | undefined>): Record<string, Json> {
  if (!metadata) {
    return {};
  }

  const sanitized: Record<string, Json> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (value !== undefined) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Records a security-relevant administrative or account lifecycle event in `audit_logs`.
 * Requires `SUPABASE_SECRET_KEY` because `audit_logs` permits reads only for admins under RLS
 * and disallows direct authenticated client inserts.
 */
export async function recordAuditEvent(event: AuditEventInput): Promise<void> {
  if (!hasSupabaseAdminSecret()) {
    console.warn(
      `[audit] Skipping persistent audit log for "${event.action}" because SUPABASE_SECRET_KEY is not configured.`
    );
    return;
  }

  try {
    const adminClient = createSupabaseServiceRoleClient();
    const { error } = await adminClient.from("audit_logs").insert({
      actor_id: event.actorId,
      action: event.action,
      target_type: event.targetType,
      target_id: event.targetId ?? null,
      metadata: sanitizeMetadata(event.metadata),
    });

    if (error) {
      console.warn(
        `[audit] Failed to persist audit log for "${event.action}": ${error.code ?? "unknown"}`
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    console.warn(`[audit] Unexpected audit error for "${event.action}": ${message}`);
  }
}
