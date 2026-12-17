import { describe, expect, it } from 'vitest'
import { lookupDomain, resolve } from '@/lib/dns'
import { fakeFetch } from './fake-dns'

describe('lookupDomain', () => {
  it('stops after one query for unregistered names', async () => {
    const f = fakeFetch({})
    expect(await lookupDomain('nothing-here.com', f)).toEqual({ registered: false, ns: [], a: [], mx: [] })
    expect(f.calls).toHaveLength(1)
  })
  it('collects NS, A and MX for registered names and drops null MX', async () => {
    const f = fakeFetch({ 'x.com': { ns: ['NS1.Host.com.'], a: ['1.2.3.4'], mx: ['0 .'] } })
    expect(await lookupDomain('x.com', f)).toEqual({ registered: true, ns: ['ns1.host.com'], a: ['1.2.3.4'], mx: [] })
  })
  it('falls back to the second resolver and reports unknown when both fail', async () => {
    const f = fakeFetch({ 'x.com': { fail: true } })
    expect((await resolve('x.com', 'NS', f)).status).toBe('error')
    expect(f.calls).toHaveLength(2)
    expect(f.calls[1]).toContain('dns.google')
    expect((await lookupDomain('x.com', f)).registered).toBeNull()
  })
})
