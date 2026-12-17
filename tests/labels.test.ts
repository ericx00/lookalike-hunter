import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('browser bundle safety', () => {
  it('keeps Node-only modules out of code that runs in the browser', () => {
    for (const file of ['app/scanner.tsx', 'app/nav.tsx', 'lib/labels.ts', 'lib/score.ts', 'lib/site.ts']) {
      const valueImports = readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l.startsWith('import ') && !l.startsWith('import type '))
      for (const line of valueImports) {
        expect(line, file).not.toMatch(/'node:|@\/lib\/(permute|domain|scan|dns|ct)'|'\.\/(permute|domain|scan|dns|ct)'/)
      }
    }
  })
})
