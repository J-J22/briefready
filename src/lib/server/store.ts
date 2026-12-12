// A tiny key-value store for short deal links and live status. Server only.
//
// Uses Upstash Redis over its REST API when its keys are set (free tier; Vercel's Upstash
// integration names them KV_REST_API_URL / KV_REST_API_TOKEN), otherwise memory (dev, tests).
// Deals and their events, accounts, and (only for people who turned it on) their saved briefs and
// scopes. Every key expires.

export interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  /** Set only if the key doesn't exist yet. True when it was set. */
  setNew(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  incr(key: string, ttlSeconds: number): Promise<number>;
  del(key: string): Promise<void>;
}

export function createUpstashStore(url: string, token: string, fetchImpl: typeof fetch = fetch): Store {
  const call = async (cmd: (string | number)[]): Promise<unknown> => {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmd),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`store ${res.status}`);
    return ((await res.json()) as { result?: unknown }).result ?? null;
  };
  return {
    async get(key) { const r = await call(["GET", key]); return typeof r === "string" ? r : null; },
    async set(key, value, ttl) { await call(["SET", key, value, "EX", ttl]); },
    async setNew(key, value, ttl) { return (await call(["SET", key, value, "EX", ttl, "NX"])) === "OK"; },
    async incr(key, ttl) {
      const n = Number(await call(["INCR", key]));
      if (n === 1) await call(["EXPIRE", key, ttl]);
      return n;
    },
    async del(key) { await call(["DEL", key]); },
  };
}

export function createMemoryStore(now: () => number = Date.now): Store {
  const m = new Map<string, { v: string; until: number }>();
  const live = (k: string) => {
    const e = m.get(k);
    if (e && e.until <= now()) m.delete(k);
    return m.get(k);
  };
  return {
    async get(k) { return live(k)?.v ?? null; },
    async set(k, v, ttl) { m.set(k, { v, until: now() + ttl * 1000 }); },
    async setNew(k, v, ttl) { if (live(k)) return false; m.set(k, { v, until: now() + ttl * 1000 }); return true; },
    async incr(k, ttl) { const n = Number(live(k)?.v ?? 0) + 1; m.set(k, { v: String(n), until: live(k)?.until ?? now() + ttl * 1000 }); return n; },
    async del(k) { m.delete(k); },
  };
}

let shared: Store | null = null;
/** The store for this server: Upstash when configured, memory otherwise. */
export function serverStore(): Store {
  if (shared) return shared;
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  shared = url && token ? createUpstashStore(url, token) : createMemoryStore();
  return shared;
}
export const storeIsDurable = () => Boolean((process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL) && (process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN));
