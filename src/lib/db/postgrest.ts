/**
 * Normalizes PostgREST single-row or array RPC return payloads into a single row or null.
 */
export function unwrapFirstRow<T>(data: T | T[] | null | undefined): T | null {
  if (data === null || data === undefined) {
    return null;
  }
  if (Array.isArray(data)) {
    return data[0] ?? null;
  }
  return data;
}

/**
 * Normalizes Supabase foreign-key relation joins that may return either an object or 1-element array.
 */
export function normalizeJoinedRelation<T>(relation: T | T[] | null | undefined): T | null {
  if (relation === null || relation === undefined) {
    return null;
  }
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }
  return relation;
}
