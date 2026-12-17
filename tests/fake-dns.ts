import type { FetchLike } from '@/lib/dns'

type Zone = { ns?: string[]; a?: string[]; mx?: string[]; fail?: boolean }
const CODES = { NS: 2, A: 1, MX: 15 } as const

/** A tiny in-memory DNS-over-HTTPS server. Names not in the map answer NXDOMAIN. */
export function fakeFetch(zones: Record<string, Zone>, crt: unknown[] | 'down' = []): FetchLike & { calls: string[] } {
  const calls: string[] = []
  const fn = (async (input: string) => {
    calls.push(input)
    const url = new URL(input)
    if (url.hostname === 'crt.sh') {
      if (crt === 'down') return new Response('busy', { status: 503 })
      return Response.json(crt)
    }
    const name = url.searchParams.get('name') ?? ''
    const type = (url.searchParams.get('type') ?? 'A') as keyof typeof CODES
    const zone = zones[name]
    if (zone?.fail) return new Response('err', { status: 500 })
    if (!zone) return Response.json({ Status: 3 })
    const key = type.toLowerCase() as 'ns' | 'a' | 'mx'
    const answers = (zone[key] ?? []).map((data) => ({ name, type: CODES[type], data }))
    return Response.json({ Status: 0, Answer: answers })
  }) as FetchLike & { calls: string[] }
  fn.calls = calls
  return fn
}
