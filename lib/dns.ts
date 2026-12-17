/**
 * DNS lookups over HTTPS (RFC 8484 JSON flavour). Serverless functions cannot send raw UDP
 * DNS, so we ask Cloudflare's public resolver and fall back to Google's.
 * Only public DNS is touched: the tool never connects to the look-alike sites themselves.
 */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

type DohAnswer = { name: string; type: number; data: string }
type DohResponse = { Status: number; Answer?: DohAnswer[] }

const RESOLVERS = ['https://cloudflare-dns.com/dns-query', 'https://dns.google/resolve']
const TYPE_CODES = { A: 1, NS: 2, MX: 15, AAAA: 28 } as const
type RecordType = keyof typeof TYPE_CODES

export type Lookup = { status: 'ok' | 'nxdomain' | 'error'; records: string[] }

export async function resolve(name: string, type: RecordType, fetcher: FetchLike = fetch, timeoutMs = 4000): Promise<Lookup> {
  for (const base of RESOLVERS) {
    try {
      const url = `${base}?name=${encodeURIComponent(name)}&type=${type}`
      const res = await fetcher(url, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(timeoutMs) })
      if (!res.ok) continue
      const body = (await res.json()) as DohResponse
      if (body.Status === 3) return { status: 'nxdomain', records: [] }
      if (body.Status !== 0) continue
      const code = TYPE_CODES[type]
      const records = (body.Answer ?? [])
        .filter((a) => a.type === code)
        .map((a) => a.data.replace(/\.$/, '').toLowerCase())
      return { status: 'ok', records }
    } catch {
      // try the next resolver
    }
  }
  return { status: 'error', records: [] }
}

export type DomainDns = {
  registered: boolean | null // null = the resolvers could not say
  ns: string[]
  a: string[]
  mx: string[]
}

/** One NS query decides whether the name is delegated (registered). Only registered names get the A and MX follow-ups. */
export async function lookupDomain(domain: string, fetcher: FetchLike = fetch): Promise<DomainDns> {
  const ns = await resolve(domain, 'NS', fetcher)
  if (ns.status === 'nxdomain') return { registered: false, ns: [], a: [], mx: [] }
  if (ns.status === 'error') return { registered: null, ns: [], a: [], mx: [] }
  const [a, mx] = await Promise.all([resolve(domain, 'A', fetcher), resolve(domain, 'MX', fetcher)])
  // An NS answer of "ok" with no records can happen for names that exist only as parents of other names; a real registration has NS records or at least an A record.
  const registered = ns.records.length > 0 || a.records.length > 0
  return {
    registered,
    ns: ns.records,
    a: a.records,
    // MX "0 ." is a null MX (RFC 7505): the owner says the name sends and receives no mail.
    mx: mx.records.filter((r) => !/^0\s+\.?$/.test(r)),
  }
}

/** Groups nameservers by their registrable provider, so ns1.cloudflare.com and ns2.cloudflare.com count as one. */
export function nsProviders(ns: string[]): Set<string> {
  return new Set(ns.map((n) => n.split('.').slice(-2).join('.')))
}
