import { describe, expect, it } from 'vitest'
import { parseBatch } from './batch'
import { example } from './model'

const empty = { title: 'Empty', events: [], links: [] }

describe('batch entry', () => {
  it('reads every supported date form, skips blank lines and adds no links', () => {
    const batch = parseBatch('1914 | A\n\n1914-06 | B\n1914-06-28 | C\nc. 1914 | D\n500 BCE | E\n? | F\n', empty)
    expect(batch.errors).toBe(0)
    expect(batch.events.map(event => [event.date, event.title])).toEqual([
      ['1914', 'A'], ['1914-06', 'B'], ['1914-06-28', 'C'], ['c. 1914', 'D'], ['500 BCE', 'E'], ['?', 'F'],
    ])
    expect(batch.rows.map(row => row.line)).toEqual([1, 3, 4, 5, 6, 7])
  })

  it('reports each bad line by number and adds nothing for it', () => {
    const batch = parseBatch('1914-13 | Bad month\nNo separator here\n0 | Year zero\n1914 | \n1915 | Fine', empty)
    expect(batch.errors).toBe(4)
    expect(batch.rows[0]).toMatchObject({ line: 1, error: expect.stringMatching(/month/) })
    expect(batch.rows[1].error).toMatch(/\|/)
    expect(batch.rows[2].error).toMatch(/year 0/)
    expect(batch.rows[3].error).toMatch(/title/)
    expect(batch.events.map(event => event.title)).toEqual(['Fine'])
  })

  it('keeps ids unique within the batch and against the web', () => {
    const batch = parseBatch('1914-08-04 | Britain enters\n1914 | Same\n1915 | Same', { ...example, events: example.events.slice(0, 3) })
    expect(new Set(batch.events.map(event => event.id)).size).toBe(3)
  })

  it('warns about repeated title and date without blocking', () => {
    const batch = parseBatch('1914-08-04 | Britain enters the war\n1900 | X\n1900 | x', example)
    expect(batch.errors).toBe(0)
    expect(batch.rows[0].warning).toMatch(/already has this title and date/)
    expect(batch.rows[2].warning).toMatch(/already has this title and date/)
    expect(batch.events).toHaveLength(3)
  })

  it('refuses to go past 50 events', () => {
    const lines = Array.from({ length: 38 }, (_, i) => `${1900 + i} | Event ${i}`).join('\n')
    const batch = parseBatch(lines, example)
    expect(batch.tooMany).toMatch(/room for 37 more events/)
    expect(parseBatch(lines.split('\n').slice(0, 37).join('\n'), example).tooMany).toBeUndefined()
  })
})
