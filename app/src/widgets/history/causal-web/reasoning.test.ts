import { describe, expect, it } from 'vitest'
import { example, linkKey, type Web } from './model'
import { duplicateWarning, linkWarnings, reasonWarnings } from './reasoning'

const kinds = (warnings: { kind: string }[]) => warnings.map(warning => warning.kind)
const GOOD = 'The ultimatum forced Serbia to decide quickly whether to accept demands that threatened its sovereignty.'

describe('reasoning checks on an explanation', () => {
  it('flags explanations under eight words but not empty or longer ones', () => {
    expect(kinds(reasonWarnings('It led to war.'))).toEqual(['short'])
    expect(reasonWarnings('')).toEqual([])
    expect(reasonWarnings(GOOD)).toEqual([])
  })

  it('flags timing-only reasoning', () => {
    expect(kinds(reasonWarnings('The assassination happened first and the war came after it, over the summer.'))).toEqual(['timing'])
    expect(kinds(reasonWarnings('This event preceded the treaty by several months in that same year.'))).toEqual(['timing'])
    expect(kinds(reasonWarnings('First the ultimatum, then the declaration of war a few days afterwards.'))).toEqual(['timing'])
  })

  it('does not flag sequence words when the explanation says what changed', () => {
    expect(reasonWarnings('After that, Vienna felt able to risk war because Berlin promised support.')).toEqual([])
  })

  it('finds nothing to question in the example’s explanations', () => {
    for (const link of example.links) expect(linkWarnings(example, link, linkKey(link))).toEqual([])
  })
})

describe('reasoning checks on a link', () => {
  const web: Web = {
    title: 'Dates',
    events: [
      { id: 'a', title: 'A', date: '1914-06-28' },
      { id: 'b', title: 'B', date: '1915' },
      { id: 'c', title: 'C', date: '1914' },
      { id: 'd', title: 'D', date: 'c. 1913' },
      { id: 'e', title: 'E', date: '?' },
      { id: 'f', title: 'F', date: '1910', end: '1916' },
    ],
    links: [],
  }
  const check = (from: string, to: string) => kinds(linkWarnings(web, { from, to, reason: GOOD }))

  it('warns when the effect clearly ended before the cause began', () => {
    expect(check('b', 'a')).toEqual(['order'])
    expect(check('a', 'b')).toEqual([])
  })

  it('never treats overlapping, incomplete, approximate or unknown dates as a contradiction', () => {
    expect(check('a', 'c')).toEqual([]) // 1914 contains June 28, 1914
    expect(check('a', 'd')).toEqual([]) // c. 1913 is approximate
    expect(check('a', 'e')).toEqual([]) // unknown
    expect(check('b', 'f')).toEqual([]) // 1910–1916 overlaps 1915
  })

  it('warns when a link closes a loop, naming the way back', () => {
    const looped = { ...web, links: [{ from: 'a', to: 'b', type: 'direct' as const, reason: GOOD }, { from: 'b', to: 'c', type: 'direct' as const, reason: GOOD }] }
    const found = linkWarnings(looped, { from: 'c', to: 'a', reason: GOOD })
    expect(kinds(found)).toContain('cycle')
    expect(found.find(warning => warning.kind === 'cycle')!.text).toContain('A → B → C')
    // Editing an existing link doesn't count that link as its own loop.
    expect(kinds(linkWarnings(looped, { from: 'a', to: 'b', reason: GOOD }, 'a>b'))).toEqual([])
  })

  it('warns, without blocking, about an event with the same title and date', () => {
    expect(duplicateWarning(example, { title: ' britain enters THE WAR ', date: '1914-08-04' })?.text).toContain('Britain enters the war')
    expect(duplicateWarning(example, { title: 'Britain enters the war', date: '1914-08-05' })).toBeNull()
    expect(duplicateWarning(example, { title: 'Britain enters the war', date: '1914-08-04' }, 'britain')).toBeNull()
  })
})
