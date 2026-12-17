import { describe, expect, it } from 'vitest'
import { scoreCandidate } from '@/lib/score'

const original = { ns: ['ns1.real.net', 'ns2.real.net'], a: ['196.201.214.1'] }
const now = new Date('2026-12-17T00:00:00Z')

describe('scoreCandidate', () => {
  it('rates a fresh, mail-ready look-alike as high risk', () => {
    const r = scoreCandidate({
      technique: 'keyword',
      dns: { registered: true, ns: ['ns1.cheap-host.com'], a: ['45.1.1.1'], mx: ['10 mx.cheap-host.com'] },
      original,
      certFirstSeen: '2026-12-10T00:00:00',
      now,
    })
    expect(r.risk).toBe('high')
    expect(r.signals).toEqual(expect.arrayContaining(['website', 'mail', 'fresh-cert', 'scam-word']))
    expect(r.score).toBeLessThanOrEqual(100)
  })
  it('treats a bare registration as low risk', () => {
    const r = scoreCandidate({ technique: 'omission', dns: { registered: true, ns: ['ns1.x.com'], a: [], mx: [] }, original })
    expect(r).toEqual({ score: 25, risk: 'low', signals: [] })
  })
  it('discounts names that point at the brand itself', () => {
    const r = scoreCandidate({
      technique: 'tld-swap',
      dns: { registered: true, ns: ['ns1.real.net', 'ns2.real.net'], a: ['196.201.214.1'], mx: ['10 mail.real.net'] },
      original,
      now,
    })
    expect(r.signals).toEqual(expect.arrayContaining(['same-ips', 'same-ns']))
    expect(r.risk).toBe('low')
  })
  it('discounts parked names', () => {
    const r = scoreCandidate({ technique: 'omission', dns: { registered: true, ns: ['ns1.sedoparking.com'], a: ['1.2.3.4'], mx: [] }, original })
    expect(r.signals).toContain('parked')
    expect(r.score).toBe(30)
  })
  it('gives older certificates less weight than fresh ones', () => {
    const base = { technique: 'omission' as const, dns: { registered: true, ns: ['a.b.com'], a: [], mx: [] }, original, now }
    const old = scoreCandidate({ ...base, certFirstSeen: '2025-01-01T00:00:00' })
    const fresh = scoreCandidate({ ...base, certFirstSeen: '2026-12-16T00:00:00' })
    expect(old.signals).toContain('cert')
    expect(fresh.score).toBeGreaterThan(old.score)
  })
})
