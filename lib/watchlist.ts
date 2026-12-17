import type { Risk, Signal } from './score'

export type WatchFinding = {
  domain: string
  display: string
  technique: string
  score: number
  risk: Risk
  signals: Signal[]
  /** First day the daily watch saw this name registered. */
  firstSeen: string
  certFirstSeen: string | null
}

export type WatchBrand = {
  name: string
  domain: string
  checked: number
  registered: number
  unresolved: number
  certLogs: 'ok' | 'unavailable' | 'skipped'
  findings: WatchFinding[]
}

export type Watchlist = { updatedAt: string | null; brands: WatchBrand[] }

/** Kenyan brands that scammers imitate most: mobile money, the tax and government portals, the big banks and the power company. */
export const KENYA_BRANDS: Array<{ name: string; domain: string }> = [
  { name: 'Safaricom (M-PESA)', domain: 'safaricom.co.ke' },
  { name: 'Kenya Revenue Authority', domain: 'kra.go.ke' },
  { name: 'eCitizen', domain: 'ecitizen.go.ke' },
  { name: 'Kenya Power', domain: 'kplc.co.ke' },
  { name: 'KCB Group', domain: 'kcbgroup.com' },
  { name: 'Equity Bank', domain: 'equitybank.co.ke' },
  { name: 'Co-operative Bank', domain: 'co-opbank.co.ke' },
  { name: 'NCBA', domain: 'ncbagroup.com' },
  { name: 'Stanbic Bank Kenya', domain: 'stanbicbank.co.ke' },
  { name: 'Absa Bank Kenya', domain: 'absabank.co.ke' },
]

/** Carries "first seen" dates over from the previous run, so the page can show what is new. */
export function mergeFirstSeen(prev: Watchlist | null, brandDomain: string, domain: string, today: string): string {
  const old = prev?.brands.find((b) => b.domain === brandDomain)?.findings.find((f) => f.domain === domain)
  return old?.firstSeen ?? today
}
