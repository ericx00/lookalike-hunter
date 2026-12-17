/**
 * Daily Kenya watchlist. Run by .github/workflows/watch.yml, which commits the updated JSON;
 * the commit redeploys the site on Vercel, so the page needs no database.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { scan } from '../lib/scan'
import { KENYA_BRANDS, mergeFirstSeen, type Watchlist, type WatchBrand } from '../lib/watchlist'

const FILE = new URL('../data/watchlist.json', import.meta.url)
const MAX_PER_BRAND = 25

async function main() {
  let prev: Watchlist | null = null
  try {
    prev = JSON.parse(await readFile(FILE, 'utf8')) as Watchlist
  } catch {
    prev = null
  }
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const brands: WatchBrand[] = []

  // One brand at a time, gently, so the public resolvers are never hammered.
  for (const brand of KENYA_BRANDS) {
    const result = await scan(brand.domain, { concurrency: 12, now, certTimeoutMs: 45000, certRetries: 2 })
    const findings = result.findings
      .filter((f) => f.risk !== 'low')
      .slice(0, MAX_PER_BRAND)
      .map((f) => ({
        domain: f.domain,
        display: f.display,
        technique: f.technique,
        score: f.score,
        risk: f.risk,
        signals: f.signals,
        firstSeen: mergeFirstSeen(prev, brand.domain, f.domain, today),
        certFirstSeen: f.certFirstSeen,
      }))
    brands.push({
      name: brand.name,
      domain: brand.domain,
      checked: result.checked,
      registered: result.registered,
      unresolved: result.unresolved,
      certLogs: result.certLogs,
      findings,
    })
    console.log(`${brand.domain}: ${result.registered} registered, ${findings.length} medium or high, ${result.unresolved} unresolved`)
  }

  const failed = brands.filter((b) => b.checked > 0 && b.unresolved / b.checked > 0.5)
  if (failed.length === brands.length) {
    // Every brand mostly failed: keep yesterday's file rather than publish an empty list.
    console.error('DNS resolvers mostly failed; keeping the previous watchlist.')
    process.exitCode = 1
    return
  }
  const out: Watchlist = { updatedAt: now.toISOString(), brands }
  await writeFile(FILE, `${JSON.stringify(out, null, 2)}\n`)
}

void main()
