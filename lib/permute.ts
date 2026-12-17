import { domainToASCII } from 'node:url'
import type { ParsedDomain } from './domain'

import type { Technique } from './labels'
export { TECHNIQUE_LABELS, type Technique } from './labels'

export type Candidate = {
  /** ASCII form (punycode for international names), used for lookups. */
  domain: string
  technique: Technique
}

/** QWERTY neighbours, the layout used on almost every phone and laptop in Kenya. */
const KEYBOARD: Record<string, string> = {
  '1': '2q', '2': '3wq1', '3': '4ew2', '4': '5re3', '5': '6tr4', '6': '7yt5', '7': '8uy6', '8': '9iu7', '9': '0oi8', '0': 'po9',
  q: '12wa', w: '3esaq2', e: '4rdsw3', r: '5tfde4', t: '6ygfr5', y: '7uhgt6', u: '8ijhy7', i: '9okju8', o: '0plki9', p: 'lo0',
  a: 'qwsz', s: 'edxzaw', d: 'rfcxse', f: 'tgvcdr', g: 'yhbvft', h: 'ujnbgy', j: 'ikmnhu', k: 'olmji', l: 'kop',
  z: 'asx', x: 'zsdc', c: 'xdfv', v: 'cfgb', b: 'vghn', n: 'bhjm', m: 'njk',
}

/** ASCII strings that read as the original at a glance. */
const ASCII_GLYPHS: Record<string, string[]> = {
  a: ['4'], b: ['d', 'lb'], c: ['e'], d: ['b', 'cl'], e: ['c'], g: ['q'], h: ['lh'], i: ['1', 'l'],
  k: ['lc'], l: ['1', 'i'], m: ['n', 'nn', 'rn'], n: ['m', 'r'], o: ['0'], q: ['g'], s: ['5'],
  u: ['v'], v: ['u'], w: ['vv'], z: ['2'],
}
/** Multi-letter sequences that collapse into one look-alike. */
const ASCII_SEQUENCES: Array<[string, string]> = [['rn', 'm'], ['cl', 'd'], ['vv', 'w'], ['nn', 'm']]

/** Cyrillic and Greek letters that are pixel-identical to Latin ones in most fonts. */
const UNICODE_GLYPHS: Record<string, string[]> = {
  a: ['а'], c: ['с'], e: ['е'], i: ['і'], j: ['ј'], o: ['о', 'ο'], p: ['р'], s: ['ѕ'], x: ['х'], y: ['у'],
}

/** Words scammers bolt onto brand names. "mpesa" and "kra" are here because they are the local favourites. */
const KEYWORDS = ['login', 'secure', 'verify', 'account', 'update', 'support', 'online', 'portal', 'pay', 'mpesa', 'bonus', 'promo', 'help', 'app']

/** Endings that are cheap, popular with phishers, or local to East Africa. */
const ALT_SUFFIXES = [
  'com', 'net', 'org', 'info', 'co', 'io', 'app', 'online', 'site', 'xyz', 'top', 'shop', 'live', 'click', 'link', 'icu', 'vip', 'support',
  'ke', 'co.ke', 'or.ke', 'me.ke', 'info.ke', 'africa', 'co.ug', 'co.tz', 'co.za',
]

const VOWELS = 'aeiou'
const LABEL_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/

function validLabel(label: string): boolean {
  return LABEL_RE.test(label) && !label.includes('--')
}

/** Generates look-alike domains for a parsed domain. Pure and deterministic, so it is easy to test. */
export function permutations(parsed: ParsedDomain): Candidate[] {
  const { label, suffix } = parsed
  const out = new Map<string, Technique>()
  const add = (l: string, technique: Technique, sfx = suffix) => {
    if (!validLabel(l)) return
    const domain = `${l}.${sfx}`
    if (domain === parsed.domain || out.has(domain)) return
    out.set(domain, technique)
  }

  for (let i = 0; i < label.length; i++) {
    const ch = label[i] as string
    const before = label.slice(0, i)
    const after = label.slice(i + 1)

    if (label.length > 2) add(before + after, 'omission')
    add(before + ch + ch + after, 'repetition')
    if (i < label.length - 1) {
      const next = label[i + 1] as string
      if (next !== ch) add(before + next + ch + label.slice(i + 2), 'transposition')
    }
    for (const k of KEYBOARD[ch] ?? '') {
      add(before + k + after, 'replacement')
      add(before + k + ch + after, 'insertion')
      add(before + ch + k + after, 'insertion')
    }
    for (const g of ASCII_GLYPHS[ch] ?? []) add(before + g + after, 'homoglyph')
    if (VOWELS.includes(ch)) for (const v of VOWELS) if (v !== ch) add(before + v + after, 'vowel-swap')
    if (i > 0) add(before + '-' + label.slice(i), 'hyphenation')

    // Bitsquatting: a single flipped bit in memory or on the wire turns one letter into another.
    const code = ch.charCodeAt(0)
    for (let b = 0; b < 8; b++) {
      const flipped = String.fromCharCode(code ^ (1 << b))
      if (/^[a-z0-9-]$/.test(flipped)) add(before + flipped + after, 'bitsquatting')
    }

    // International look-alikes, e.g. Cyrillic "а" for Latin "a". Stored as punycode.
    for (const g of UNICODE_GLYPHS[ch] ?? []) {
      const ascii = domainToASCII(`${before}${g}${after}.${suffix}`)
      if (ascii && ascii !== parsed.domain && !out.has(ascii)) out.set(ascii, 'idn-homoglyph')
    }
  }

  for (const [seq, rep] of ASCII_SEQUENCES) {
    let idx = label.indexOf(seq)
    while (idx !== -1) {
      add(label.slice(0, idx) + rep + label.slice(idx + seq.length), 'homoglyph')
      idx = label.indexOf(seq, idx + 1)
    }
  }

  for (const c of 'abcdefghijklmnopqrstuvwxyz0123456789') add(label + c, 'addition')

  for (const kw of KEYWORDS) {
    add(`${label}-${kw}`, 'keyword')
    add(`${kw}-${label}`, 'keyword')
    add(`${label}${kw}`, 'keyword')
  }

  for (const sfx of ALT_SUFFIXES) if (sfx !== suffix) add(label, 'tld-swap', sfx)

  return [...out].map(([domain, technique]) => ({ domain, technique }))
}

/** Order in which a time-boxed scan should check candidates: the tricks real phishing campaigns use most come first. */
const PRIORITY: Technique[] = [
  'tld-swap', 'keyword', 'homoglyph', 'idn-homoglyph', 'omission', 'hyphenation', 'transposition',
  'repetition', 'replacement', 'vowel-swap', 'addition', 'insertion', 'bitsquatting',
]

export function prioritise(candidates: Candidate[], limit: number): Candidate[] {
  const rank = new Map(PRIORITY.map((t, i) => [t, i]))
  return [...candidates]
    .sort((a, b) => (rank.get(a.technique) ?? 99) - (rank.get(b.technique) ?? 99) || a.domain.localeCompare(b.domain))
    .slice(0, limit)
}
