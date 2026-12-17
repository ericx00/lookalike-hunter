import { describe, expect, it } from 'vitest'
import { parseDomain } from '@/lib/domain'
import { permutations, prioritise } from '@/lib/permute'

const target = parseDomain('safaricom.co.ke')!
const all = permutations(target)
const names = new Set(all.map((c) => c.domain))

describe('permutations', () => {
  it('covers the classic typo tricks', () => {
    expect(names.has('safricom.co.ke')).toBe(true) // omission
    expect(names.has('saffaricom.co.ke')).toBe(true) // repetition
    expect(names.has('asfaricom.co.ke')).toBe(true) // transposition
    expect(names.has('safaricon.co.ke')).toBe(true) // homoglyph m to n
    expect(names.has('safarlcom.co.ke')).toBe(true) // homoglyph i to l
    expect(names.has('safaricorn.co.ke')).toBe(true) // m to rn
  })
  it('adds local scam words and endings', () => {
    expect(names.has('safaricom-mpesa.co.ke')).toBe(true)
    expect(names.has('safaricom.com')).toBe(true)
    expect(names.has('safaricom.africa')).toBe(true)
    expect(names.has('safaricom.co.ug')).toBe(true)
  })
  it('includes Cyrillic look-alikes in punycode', () => {
    const idn = all.filter((c) => c.technique === 'idn-homoglyph')
    expect(idn.length).toBeGreaterThan(5)
    expect(idn.every((c) => c.domain.startsWith('xn--'))).toBe(true)
  })
  it('never returns the original, duplicates or invalid labels', () => {
    expect(names.has('safaricom.co.ke')).toBe(false)
    expect(names.size).toBe(all.length)
    for (const c of all) {
      for (const label of c.domain.split('.')) expect(label).toMatch(/^(?!-)[a-z0-9-]{1,63}(?<!-)$/)
    }
  })
  it('is deterministic', () => {
    expect(permutations(target)).toEqual(all)
  })
})

describe('prioritise', () => {
  it('puts ending swaps and scam words before rarer tricks, and respects the limit', () => {
    const top = prioritise(all, 50)
    expect(top).toHaveLength(50)
    expect(top[0]?.technique).toBe('tld-swap')
    expect(top.some((c) => c.technique === 'bitsquatting')).toBe(false)
  })
})
