import { describe, expect, it } from 'vitest'
import { scan } from '@/lib/scan'
import { fakeFetch } from './fake-dns'

const now = new Date('2026-12-17T00:00:00Z')
const zones = {
  'safaricom.co.ke': { ns: ['ns1.safaricom.co.ke'], a: ['196.201.214.1'], mx: ['10 mail.safaricom.co.ke'] },
  'safaricom-mpesa.co.ke': { ns: ['ns1.cheaphost.com'], a: ['45.9.9.9'], mx: ['10 mx.cheaphost.com'] },
  'safaricom.com': { ns: ['ns1.safaricom.co.ke'], a: ['196.201.214.1'] },
  'safricom.co.ke': { ns: ['ns1.sedoparking.com'], a: ['64.190.63.1'] },
  'safaricom-zawadi.com': { ns: ['ns1.cheaphost.com'], a: ['45.9.9.10'], mx: ['10 mx.cheaphost.com'] },
}
const crt = [
  { name_value: 'safaricom-mpesa.co.ke\nwww.safaricom-mpesa.co.ke', not_before: '2026-12-12T08:00:00', issuer_name: 'C=US, O=Let\'s Encrypt, CN=R11' },
  { name_value: 'safaricom-zawadi.com', not_before: '2026-12-15T08:00:00', issuer_name: 'C=US, O=Google Trust Services, CN=WR1' },
  { name_value: 'safaricom.github.io', not_before: '2026-12-15T08:00:00', issuer_name: 'O=DigiCert' },
]

describe('scan', () => {
  it('finds, scores and ranks the look-alikes', async () => {
    const r = await scan('https://www.safaricom.co.ke', { fetcher: fakeFetch(zones, crt), now })
    expect(r.target.domain).toBe('safaricom.co.ke')
    expect(r.certLogs).toBe('ok')
    const byDomain = Object.fromEntries(r.findings.map((f) => [f.domain, f]))

    expect(byDomain['safaricom-mpesa.co.ke']?.risk).toBe('high')
    expect(byDomain['safaricom-mpesa.co.ke']?.signals).toContain('fresh-cert')
    // Found only through certificate logs, not by the generator.
    expect(byDomain['safaricom-zawadi.com']?.technique).toBe('cert-log')
    expect(byDomain['safaricom-zawadi.com']?.risk).toBe('high')
    // The brand's own defensive registration and a parked name rank low.
    expect(byDomain['safaricom.com']?.risk).toBe('low')
    expect(byDomain['safricom.co.ke']?.signals).toContain('parked')
    // Hosting platforms that merely carry the brand in a subdomain are not flagged.
    expect(byDomain['github.io']).toBeUndefined()

    expect(r.findings[0]?.score).toBeGreaterThanOrEqual(r.findings.at(-1)?.score ?? 0)
    expect(r.registered).toBe(4)
  })
  it('still works when the certificate log is down', async () => {
    const r = await scan('safaricom.co.ke', { fetcher: fakeFetch(zones, 'down'), now })
    expect(r.certLogs).toBe('unavailable')
    expect(r.findings.some((f) => f.domain === 'safaricom-mpesa.co.ke')).toBe(true)
  })
  it('caps the number of lookups', async () => {
    const f = fakeFetch(zones)
    const r = await scan('safaricom.co.ke', { fetcher: f, maxCandidates: 40, useCertLogs: false, now })
    expect(r.checked).toBe(40)
    expect(r.certLogs).toBe('skipped')
  })
  it('rejects bad input', async () => {
    await expect(scan('not a domain', { fetcher: fakeFetch({}) })).rejects.toThrow('invalid-domain')
  })
})
