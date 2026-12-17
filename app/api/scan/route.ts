import { NextResponse } from 'next/server'
import { parseDomain } from '@/lib/domain'
import { SlidingWindow, TtlCache, clientKey } from '@/lib/ratelimit'
import { scan, type ScanResult } from '@/lib/scan'

export const runtime = 'nodejs'
export const maxDuration = 60

const perVisitor = new SlidingWindow(5, 10 * 60_000)
const perInstance = new SlidingWindow(60, 10 * 60_000)
const cache = new TtlCache<ScanResult>(60 * 60_000)

function fail(status: number, error: string, message: string, extra?: HeadersInit) {
  return NextResponse.json({ error, message }, { status, headers: extra })
}

export async function POST(request: Request) {
  // Only this site's own page may call the scanner, so it cannot be embedded as a free DNS service.
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  if (!origin || !host || new URL(origin).host !== host) {
    return fail(403, 'forbidden', 'Checks can only be started from this site.')
  }
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return fail(415, 'unsupported', 'Send the domain as JSON.')
  }
  const raw = await request.text()
  if (raw.length > 1000) return fail(413, 'too-large', 'That request is too large.')

  let domainInput = ''
  try {
    const body = JSON.parse(raw) as { domain?: unknown }
    domainInput = typeof body.domain === 'string' ? body.domain : ''
  } catch {
    return fail(400, 'bad-json', 'The request was not valid JSON.')
  }
  const parsed = parseDomain(domainInput)
  if (!parsed) {
    return fail(400, 'invalid-domain', 'That does not look like a domain. Try something like safaricom.co.ke.')
  }
  if (parsed.label.length < 3) {
    return fail(400, 'too-short', 'Names shorter than 3 letters have thousands of real look-alikes, so the check would mean nothing.')
  }

  const cached = cache.get(parsed.domain)
  if (cached) return NextResponse.json({ result: cached, cached: true })

  const visitor = perVisitor.take(clientKey(request.headers))
  if (!visitor.ok) {
    return fail(429, 'rate-limited', `You have run 5 checks in 10 minutes. Try again in ${Math.ceil(visitor.retryAfterSec / 60)} minutes.`, {
      'Retry-After': String(visitor.retryAfterSec),
    })
  }
  const global = perInstance.take('all')
  if (!global.ok) {
    return fail(503, 'busy', 'The hunter is busy right now. Try again in a few minutes.', { 'Retry-After': String(global.retryAfterSec) })
  }

  try {
    const result = await scan(parsed.domain)
    cache.set(parsed.domain, result)
    return NextResponse.json({ result, cached: false })
  } catch {
    return fail(502, 'scan-failed', 'The DNS resolvers did not answer. Please try again in a minute.')
  }
}
