/**
 * Small in-memory guards. Each serverless instance keeps its own counters, which is enough to
 * stop one visitor from turning the scanner into a free DNS flood. Nothing here is persisted.
 */
export class SlidingWindow {
  private hits = new Map<string, number[]>()
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Records a hit for key if allowed. Returns how long to wait when it is not. */
  take(key: string, now = Date.now()): { ok: true } | { ok: false; retryAfterSec: number } {
    const since = now - this.windowMs
    const recent = (this.hits.get(key) ?? []).filter((t) => t > since)
    if (recent.length >= this.limit) {
      const oldest = recent[0] ?? now
      this.hits.set(key, recent)
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000)) }
    }
    recent.push(now)
    this.hits.set(key, recent)
    if (this.hits.size > 5000) this.prune(since)
    return { ok: true }
  }

  private prune(since: number) {
    for (const [k, v] of this.hits) if (!v.some((t) => t > since)) this.hits.delete(k)
  }
}

export class TtlCache<V> {
  private store = new Map<string, { value: V; expires: number }>()
  constructor(
    private readonly ttlMs: number,
    private readonly max = 200,
  ) {}

  get(key: string, now = Date.now()): V | undefined {
    const hit = this.store.get(key)
    if (!hit) return undefined
    if (hit.expires <= now) {
      this.store.delete(key)
      return undefined
    }
    return hit.value
  }

  set(key: string, value: V, now = Date.now()) {
    if (this.store.size >= this.max) {
      const first = this.store.keys().next().value
      if (first !== undefined) this.store.delete(first)
    }
    this.store.set(key, { value, expires: now + this.ttlMs })
  }
}

/** The visitor's address as Vercel reports it. Used only as an in-memory counter key. */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || headers.get('x-real-ip') || 'unknown'
}
