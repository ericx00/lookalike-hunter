import { certsMentioning, registrable, type CertSighting } from './ct'
import { lookupDomain, type FetchLike } from './dns'
import { isMultiSuffix, parseDomain, toUnicode, type ParsedDomain } from './domain'
import { permutations, prioritise, type Technique } from './permute'
import { mapPool } from './pool'
import { scoreCandidate, type Risk, type Signal } from './score'

export type Finding = {
  domain: string
  display: string
  technique: Technique | 'cert-log'
  score: number
  risk: Risk
  signals: Signal[]
  ns: string[]
  a: string[]
  mx: string[]
  certFirstSeen: string | null
}

export type ScanResult = {
  target: ParsedDomain
  checkedAt: string
  generated: number
  checked: number
  registered: number
  unresolved: number
  certLogs: 'ok' | 'unavailable' | 'skipped'
  findings: Finding[]
}

export type ScanOptions = {
  maxCandidates?: number
  concurrency?: number
  useCertLogs?: boolean
  /** How long to wait for crt.sh. The website keeps this short; the daily Action can afford to wait. */
  certTimeoutMs?: number
  /** Extra tries for crt.sh, which is often slow or busy. */
  certRetries?: number
  fetcher?: FetchLike
  now?: Date
}

export async function scan(input: string, opts: ScanOptions = {}): Promise<ScanResult> {
  const target = parseDomain(input)
  if (!target) throw new Error('invalid-domain')
  const fetcher = opts.fetcher ?? fetch
  const now = opts.now ?? new Date()

  const all = permutations(target)
  const candidates = prioritise(all, opts.maxCandidates ?? 350)

  const [original, certs] = await Promise.all([
    lookupDomain(target.domain, fetcher),
    opts.useCertLogs === false ? Promise.resolve<CertSighting[] | null>(null) : certsWithRetry(target.label, fetcher, opts.certTimeoutMs ?? 20000, opts.certRetries ?? 0),
  ])

  const certFirstSeen = new Map<string, string>()
  for (const c of certs ?? []) {
    const reg = registrable(c.domain, isMultiSuffix)
    const prev = certFirstSeen.get(reg)
    if (!prev || c.firstSeen < prev) certFirstSeen.set(reg, c.firstSeen)
  }

  // Names seen in certificate logs that our generator did not think of (combosquats like "safaricom-zawadi.com").
  const known = new Set(candidates.map((c) => c.domain))
  const extra = [...certFirstSeen.keys()]
    // Keep only names whose registrable part carries the brand, so "safaricom.github.io" does not flag github.io.
    .filter((d) => d.includes(target.label) && d !== target.domain && !known.has(d))
    .slice(0, 60)
    .map((domain) => ({ domain, technique: 'cert-log' as const }))

  const queue = [...candidates, ...extra]
  const lookups = await mapPool(queue, opts.concurrency ?? 24, (c) => lookupDomain(c.domain, fetcher))

  const findings: Finding[] = []
  let registeredCount = 0
  let unresolved = 0
  queue.forEach((c, i) => {
    const dns = lookups[i]
    if (!dns) return
    if (dns.registered === null) unresolved++
    if (!dns.registered) return
    registeredCount++
    const seen = certFirstSeen.get(c.domain) ?? null
    const scored = scoreCandidate({
      technique: c.technique,
      dns,
      original,
      certFirstSeen: seen,
      now,
    })
    findings.push({
      domain: c.domain,
      display: toUnicode(c.domain),
      technique: c.technique,
      ...scored,
      ns: dns.ns,
      a: dns.a,
      mx: dns.mx,
      certFirstSeen: seen,
    })
  })

  findings.sort((x, y) => y.score - x.score || x.domain.localeCompare(y.domain))
  return {
    target,
    checkedAt: now.toISOString(),
    generated: all.length,
    checked: queue.length,
    registered: registeredCount,
    unresolved,
    certLogs: opts.useCertLogs === false ? 'skipped' : certs ? 'ok' : 'unavailable',
    findings,
  }
}

async function certsWithRetry(label: string, fetcher: FetchLike, timeoutMs: number, retries: number): Promise<CertSighting[] | null> {
  for (let attempt = 0; ; attempt++) {
    const certs = await certsMentioning(label, fetcher, timeoutMs)
    if (certs || attempt >= retries) return certs
    await new Promise((r) => setTimeout(r, 3000))
  }
}
