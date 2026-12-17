import { describe, expect, it } from 'vitest'
import { SlidingWindow, TtlCache, clientKey } from '@/lib/ratelimit'

describe('SlidingWindow', () => {
  it('allows the limit, then blocks until the window passes', () => {
    const w = new SlidingWindow(2, 60_000)
    expect(w.take('a', 0).ok).toBe(true)
    expect(w.take('a', 1000).ok).toBe(true)
    const blocked = w.take('a', 2000)
    expect(blocked).toEqual({ ok: false, retryAfterSec: 58 })
    expect(w.take('b', 2000).ok).toBe(true)
    expect(w.take('a', 60_001).ok).toBe(true)
  })
})

describe('TtlCache', () => {
  it('expires entries', () => {
    const c = new TtlCache<number>(1000)
    c.set('k', 1, 0)
    expect(c.get('k', 999)).toBe(1)
    expect(c.get('k', 1000)).toBeUndefined()
  })
})

describe('clientKey', () => {
  it('uses the first forwarded address', () => {
    expect(clientKey(new Headers({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' }))).toBe('1.1.1.1')
    expect(clientKey(new Headers())).toBe('unknown')
  })
})
