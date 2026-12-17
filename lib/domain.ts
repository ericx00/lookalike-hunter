import { domainToASCII, domainToUnicode } from 'node:url'

/**
 * Multi-label public suffixes we split on. A full Public Suffix List is overkill here:
 * the tool only needs to keep "co.ke" together so that "safaricom.co.ke" mutates as
 * "safaricom" + "co.ke" rather than "safaricom.co" + "ke".
 */
const MULTI_SUFFIXES = new Set([
  'co.ke', 'or.ke', 'go.ke', 'ac.ke', 'ne.ke', 'me.ke', 'sc.ke', 'info.ke', 'mobi.ke',
  'co.ug', 'or.ug', 'go.ug', 'ac.ug',
  'co.tz', 'or.tz', 'go.tz', 'ac.tz',
  'co.za', 'org.za', 'gov.za', 'ac.za',
  'com.ng', 'gov.ng', 'org.ng',
  'com.gh', 'gov.gh',
  'co.rw', 'gov.rw',
  'co.uk', 'org.uk', 'gov.uk', 'ac.uk',
  'com.au', 'com.br', 'co.in', 'co.jp', 'com.mx',
])

export type ParsedDomain = {
  /** The part a brand chooses, e.g. "safaricom". ASCII (punycode) form. */
  label: string
  /** The registry suffix, e.g. "co.ke". */
  suffix: string
  /** label + "." + suffix */
  domain: string
}

const LABEL_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/

/** Accepts "Safaricom.co.ke", "https://www.safaricom.co.ke/path" and the like. Returns null when it is not a usable domain. */
export function parseDomain(input: string): ParsedDomain | null {
  let raw = input.trim().toLowerCase()
  if (!raw || raw.length > 253) return null
  raw = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
  raw = raw.split(/[/?#:]/)[0] ?? ''
  raw = raw.replace(/\.$/, '')
  const ascii = domainToASCII(raw)
  if (!ascii) return null
  const parts = ascii.split('.')
  if (parts.length < 2 || parts.some((p) => !LABEL_RE.test(p))) return null
  if (/^\d+$/.test(parts[parts.length - 1] ?? '')) return null // an IP address

  const lastTwo = parts.slice(-2).join('.')
  const suffixLen = MULTI_SUFFIXES.has(lastTwo) && parts.length >= 3 ? 2 : 1
  const suffix = parts.slice(-suffixLen).join('.')
  const label = parts[parts.length - suffixLen - 1]
  if (!label) return null
  return { label, suffix, domain: `${label}.${suffix}` }
}

export function toUnicode(domain: string): string {
  const u = domainToUnicode(domain)
  return u || domain
}

export function toAscii(domain: string): string | null {
  const a = domainToASCII(domain)
  return a || null
}

export function isMultiSuffix(s: string): boolean {
  return MULTI_SUFFIXES.has(s)
}
