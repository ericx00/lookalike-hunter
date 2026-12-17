/** Plain-language names, kept free of Node imports so the browser bundle can use them. */
export type Technique =
  | 'omission'
  | 'repetition'
  | 'transposition'
  | 'replacement'
  | 'insertion'
  | 'homoglyph'
  | 'idn-homoglyph'
  | 'hyphenation'
  | 'bitsquatting'
  | 'vowel-swap'
  | 'addition'
  | 'keyword'
  | 'tld-swap'

export const TECHNIQUE_LABELS: Record<Technique, string> = {
  omission: 'Letter left out',
  repetition: 'Letter doubled',
  transposition: 'Letters swapped',
  replacement: 'Neighbouring key',
  insertion: 'Extra neighbouring key',
  homoglyph: 'Look-alike letters',
  'idn-homoglyph': 'Foreign look-alike letters',
  hyphenation: 'Hyphen added',
  bitsquatting: 'One-bit error',
  'vowel-swap': 'Vowel swapped',
  addition: 'Letter added at end',
  keyword: 'Scam keyword added',
  'tld-swap': 'Different ending',
}

export function techniqueLabel(t: Technique | 'cert-log'): string {
  return t === 'cert-log' ? 'Found in certificate logs' : TECHNIQUE_LABELS[t]
}
