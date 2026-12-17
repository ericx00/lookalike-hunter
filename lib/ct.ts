import type { FetchLike } from './dns'

/**
 * Certificate Transparency: every publicly trusted TLS certificate is logged. A phishing site
 * needs a certificate for the padlock, so new look-alike certificates are an early warning,
 * often before the site is live. crt.sh indexes the logs and has a free JSON endpoint.
 * It is slow and sometimes down, so every caller treats this as optional.
 */
type CrtShRow = { name_value: string; not_before: string; issuer_name: string }

export type CertSighting = { domain: string; firstSeen: string; issuer: string }

export async function certsMentioning(keyword: string, fetcher: FetchLike = fetch, timeoutMs = 9000): Promise<CertSighting[] | null> {
  if (!/^[a-z0-9-]{3,63}$/.test(keyword)) return []
  try {
    const url = `https://crt.sh/?q=${encodeURIComponent(`%${keyword}%`)}&output=json&exclude=expired`
    const res = await fetcher(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) })
    if (!res.ok) return null
    const rows = (await res.json()) as CrtShRow[]
    const byDomain = new Map<string, CertSighting>()
    for (const row of rows) {
      const issuer = /O=([^,]+)/.exec(row.issuer_name)?.[1]?.replace(/"/g, '') ?? 'Unknown issuer'
      for (const rawName of row.name_value.split('\n')) {
        const name = rawName.trim().toLowerCase().replace(/^\*\./, '')
        if (!name.includes(keyword)) continue
        const prev = byDomain.get(name)
        if (!prev || row.not_before < prev.firstSeen) byDomain.set(name, { domain: name, firstSeen: row.not_before, issuer })
      }
    }
    return [...byDomain.values()]
  } catch {
    return null
  }
}

/** Reduces a certificate name like "login.safaricom-promo.xyz" to the registrable "safaricom-promo.xyz" (good enough for the suffixes we track). */
export function registrable(name: string, multiSuffixes: (s: string) => boolean): string {
  const parts = name.split('.')
  const lastTwo = parts.slice(-2).join('.')
  const keep = multiSuffixes(lastTwo) && parts.length >= 3 ? 3 : 2
  return parts.slice(-keep).join('.')
}
