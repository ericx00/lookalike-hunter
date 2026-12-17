import { describe, expect, it } from 'vitest'
import { POST } from '@/app/api/scan/route'

function req(body: string, headers: Record<string, string> = {}) {
  return new Request('https://lookalike.example/api/scan', {
    method: 'POST',
    body,
    headers: { host: 'lookalike.example', origin: 'https://lookalike.example', 'content-type': 'application/json', ...headers },
  })
}

describe('POST /api/scan', () => {
  it('refuses calls from other sites', async () => {
    const res = await POST(req('{"domain":"x.com"}', { origin: 'https://evil.example' }))
    expect(res.status).toBe(403)
  })
  it('validates the domain before doing any lookups', async () => {
    expect((await POST(req('{"domain":"nope"}'))).status).toBe(400)
    expect((await POST(req('{"domain":"ab.com"}'))).status).toBe(400)
    expect((await POST(req('not json'))).status).toBe(400)
    expect((await POST(req('{"domain":"x.com"}', { 'content-type': 'text/plain' }))).status).toBe(415)
  })
})
