export function createIdempotencyKey(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Resolves a stable Idempotency-Key for a mutation payload object so that
 * automatic retries (e.g. TanStack Query retries) reuse the exact same key.
 */
export function resolveStableIdempotencyKey(
  keyCache: WeakMap<object, string>,
  payload: object,
  prefix: string
): string {
  const existing = keyCache.get(payload);
  if (existing) {
    return existing;
  }
  const created = createIdempotencyKey(prefix);
  keyCache.set(payload, created);
  return created;
}
