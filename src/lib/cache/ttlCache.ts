/**
 * Tiny time-based cache for expensive async loads (e.g. database reads).
 * Concurrent callers share one in-flight promise, so a burst of page views
 * triggers a single query. `invalidate()` is called after writes.
 */
export interface TtlCache<T> {
  get(load: () => Promise<T>): Promise<T>;
  invalidate(): void;
}

export function createTtlCache<T>(ttlMs: number, now: () => number = Date.now): TtlCache<T> {
  let value: T | undefined;
  let expiresAt = 0;
  let inFlight: Promise<T> | null = null;

  return {
    async get(load) {
      if (value !== undefined && now() < expiresAt) return value;
      if (inFlight) return inFlight;
      inFlight = load()
        .then((result) => {
          value = result;
          expiresAt = now() + ttlMs;
          return result;
        })
        .finally(() => {
          inFlight = null;
        });
      return inFlight;
    },
    invalidate() {
      value = undefined;
      expiresAt = 0;
    },
  };
}
