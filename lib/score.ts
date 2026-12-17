import type { DomainDns } from './dns'
import type { Technique } from './labels'

export type Signal =
  | 'website'
  | 'mail'
  | 'fresh-cert'
  | 'cert'
  | 'scam-word'
  | 'foreign-letters'
  | 'parked'
  | 'same-ips'
  | 'same-ns'

export const SIGNAL_TEXT: Record<Signal, { label: string; tone: 'bad' | 'warn' | 'ok' }> = {
  website: { label: 'Has a website address', tone: 'warn' },
  mail: { label: 'Can send and receive email', tone: 'bad' },
  'fresh-cert': { label: 'New HTTPS certificate (30 days)', tone: 'bad' },
  cert: { label: 'Has an HTTPS certificate', tone: 'warn' },
  'scam-word': { label: 'Scam keyword in the name', tone: 'warn' },
  'foreign-letters': { label: 'Uses foreign look-alike letters', tone: 'bad' },
  parked: { label: 'Parked or for sale', tone: 'ok' },
  'same-ips': { label: 'Points to the real site', tone: 'ok' },
  'same-ns': { label: 'Same nameservers as the real site', tone: 'ok' },
}

export type Risk = 'high' | 'medium' | 'low'

/** Nameserver providers that park domains or list them for sale. */
const PARKING_PROVIDERS = [
  'sedoparking.com', 'parkingcrew.net', 'bodis.com', 'above.com', 'dan.com', 'afternic.com', 'parklogic.com',
  'namebrightdns.com', 'uniregistrymarket.link', 'huge-domains.com', 'hugedomains.com', 'dsredirection.com',
]

export type ScoreInput = {
  technique: Technique | 'cert-log'
  dns: DomainDns
  original: { ns: string[]; a: string[] }
  /** ISO date of the earliest unexpired certificate for this name, if certificate logs were reachable. */
  certFirstSeen?: string | null
  now?: Date
}

export type Scored = { score: number; risk: Risk; signals: Signal[] }

export function scoreCandidate(input: ScoreInput): Scored {
  const { dns, technique, original } = input
  const signals: Signal[] = []
  let score = 25 // registered at all: someone paid for this name

  if (dns.a.length > 0) {
    signals.push('website')
    score += 15
  }
  if (dns.mx.length > 0) {
    signals.push('mail')
    score += 20
  }
  if (input.certFirstSeen) {
    const now = input.now ?? new Date()
    const ageDays = (now.getTime() - new Date(input.certFirstSeen).getTime()) / 86_400_000
    if (ageDays <= 30) {
      signals.push('fresh-cert')
      score += 20
    } else {
      signals.push('cert')
      score += 8
    }
  }
  if (technique === 'keyword') {
    signals.push('scam-word')
    score += 10
  }
  if (technique === 'idn-homoglyph') {
    signals.push('foreign-letters')
    score += 10
  }

  // Signals that the brand itself (or nobody in particular) holds the name.
  if (dns.ns.some((n) => PARKING_PROVIDERS.some((p) => n === p || n.endsWith(`.${p}`)))) {
    signals.push('parked')
    score -= 10
  }
  const originalIps = new Set(original.a)
  if (dns.a.length > 0 && dns.a.every((ip) => originalIps.has(ip))) {
    signals.push('same-ips')
    score -= 35
  }
  const sameNs =
    dns.ns.length > 0 && original.ns.length > 0 && dns.ns.length === original.ns.length && dns.ns.every((n) => original.ns.includes(n))
  if (sameNs) {
    signals.push('same-ns')
    score -= 20
  }

  score = Math.max(0, Math.min(100, score))
  const risk: Risk = score >= 60 ? 'high' : score >= 35 ? 'medium' : 'low'
  return { score, risk, signals }
}
