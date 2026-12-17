import { describe, expect, it } from 'vitest'
import { parseDomain, toUnicode } from '@/lib/domain'

describe('parseDomain', () => {
  it('keeps Kenyan second-level suffixes together', () => {
    expect(parseDomain('safaricom.co.ke')).toEqual({ label: 'safaricom', suffix: 'co.ke', domain: 'safaricom.co.ke' })
    expect(parseDomain('kra.go.ke')).toEqual({ label: 'kra', suffix: 'go.ke', domain: 'kra.go.ke' })
  })
  it('strips scheme, www, path, port and case', () => {
    expect(parseDomain('HTTPS://www.Equitybank.co.ke:443/login?x=1')?.domain).toBe('equitybank.co.ke')
    expect(parseDomain('kcbgroup.com/')?.domain).toBe('kcbgroup.com')
  })
  it('rejects IPs, bare words and junk', () => {
    expect(parseDomain('192.168.0.1')).toBeNull()
    expect(parseDomain('localhost')).toBeNull()
    expect(parseDomain('not a domain.com')).toBeNull()
    expect(parseDomain('')).toBeNull()
    expect(parseDomain('-bad.com')).toBeNull()
  })
  it('stores international names as punycode', () => {
    const p = parseDomain('sаfaricom.com') // Cyrillic а
    expect(p?.label.startsWith('xn--')).toBe(true)
    expect(toUnicode(p!.domain)).toBe('sаfaricom.com')
  })
})
