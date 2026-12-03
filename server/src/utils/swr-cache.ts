/**
 * Bounded Stale-While-Revalidate (SWR) & single-flight deduplication cache
 * for remote cloud Postgres / Supabase deployments.
 */

interface CacheEntry<T> {
  data: T;
  ts: number;
}

export interface SwrOptions {
  /** Duration cached values are considered fresh without background revalidation */
  freshMs?: number;
  /** Max duration stale values can still be served immediately while refreshing in background */
  staleMs?: number;
}

const DEFAULT_FRESH_MS = 45_000;
const DEFAULT_STALE_MS = 600_000; // 10 minutes
const MAX_ENTRIES = 160;

class BackendSwrCache {
  private store = new Map<string, CacheEntry<any>>();
  private inFlight = new Map<string, Promise<any>>();

  private setEntry<T>(key: string, data: T) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= MAX_ENTRIES) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, { data, ts: Date.now() });
  }

  private refreshInBackground<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) return existing as Promise<T>;

    const promise = fetcher()
      .then((fresh) => {
        this.setEntry(key, fresh);
        return fresh;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    return promise;
  }

  async getOrRevalidate<T>(key: string, fetcher: () => Promise<T>, options: SwrOptions = {}): Promise<T> {
    const freshMs = options.freshMs ?? DEFAULT_FRESH_MS;
    const staleMs = options.staleMs ?? DEFAULT_STALE_MS;
    const cached = this.store.get(key);
    const now = Date.now();

    if (cached && now - cached.ts < staleMs) {
      // Refresh silently in background once fresh window expires
      if (now - cached.ts >= freshMs) {
        void this.refreshInBackground(key, fetcher).catch(() => {});
      }
      return cached.data as T;
    }

    return this.refreshInBackground(key, fetcher);
  }

  invalidatePrefix(prefix: string) {
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  invalidateKey(key: string) {
    this.store.delete(key);
  }

  clearAll() {
    this.store.clear();
  }
}

export const swrCache = new BackendSwrCache();
