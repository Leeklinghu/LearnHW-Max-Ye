import { describe, expect, it } from 'vitest'
import { example } from './model'
import { checkEvent, checkLink, formatRange, makeEvent, parseWeb, readDate } from './validate'

const blank = { title: '', date: '', end: '', description: '', source: '' }

describe('dates', () => {
  it.each(['1914', '1914-06', '1914-06-28', 'c. 1898', '500 BCE', 'c. 44 BCE', '1916-02-29', '?', '1 CE'])('accepts %s', text => {
    expect(readDate(text).error).toBeUndefined()
  })

  it.each([
    ['', 'Enter a date'],
    ['0', 'no year 0'],
    ['0 BCE', 'no year 0'],
    ['1914-13', 'month'],
    ['1914-02-30', 'day'],
    ['1915-02-29', 'day'],
    ['June 1914', 'Use'],
    ['1914-6-28', 'Use'],
  ])('rejects %j', (text, message) => {
    expect(readDate(text).error).toContain(message)
  })

  it('formats exact, partial, approximate, BCE and unknown dates', () => {
    expect(formatRange('1914-08-04')).toBe('August 4, 1914')
    expect(formatRange('1914-06')).toBe('June 1914')
    expect(formatRange('c. 1898', '1914')).toBe('c. 1898 – 1914')
    expect(formatRange('500 BCE')).toBe('500 BCE')
    expect(formatRange('0044-03-15')).toBe('March 15, 44')
    expect(formatRange('?')).toBe('Unknown date')
  })
})

describe('event input', () => {
  it('requires a title and a valid date, but allows an explicit unknown date', () => {
    expect(checkEvent(blank)).toEqual({ title: expect.any(String), date: expect.any(String) })
    expect(checkEvent({ ...blank, title: 'Treaty signed', date: '?' })).toEqual({})
  })

  it('rejects an end before the start without punishing a less precise end', () => {
    expect(checkEvent({ ...blank, title: 'War', date: '1914-07-28', end: '1914-06' }).end).toMatch(/before/)
    expect(checkEvent({ ...blank, title: 'War', date: '1914-07-28', end: '1914' })).toEqual({})
    expect(checkEvent({ ...blank, title: 'Rome', date: '509 BCE', end: '27 BCE' })).toEqual({})
    expect(checkEvent({ ...blank, title: 'Rome', date: '27 BCE', end: '509 BCE' }).end).toMatch(/before/)
  })

  it('limits lengths and only accepts web links as sources', () => {
    const errors = checkEvent({ ...blank, title: 'x'.repeat(61), date: '1914', description: 'x'.repeat(301), source: 'javascript:alert(1)' })
    expect(Object.keys(errors).sort()).toEqual(['description', 'source', 'title'])
  })

  it('creates unique, readable ids and trims optional fields', () => {
    const events = [{ id: 'treaty-signed', title: 'Treaty signed', date: '?' }]
    expect(makeEvent({ ...blank, title: ' Treaty signed ', date: '1919-06-28', description: '  ' }, events))
      .toEqual({ id: 'treaty-signed-2', title: 'Treaty signed', date: '1919-06-28' })
  })
})

describe('links', () => {
  const web = {
    title: 'Test',
    events: [{ id: 'a', title: 'A', date: '1900' }, { id: 'b', title: 'B', date: '1901' }],
    links: [{ from: 'a', to: 'b', type: 'direct' as const, reason: 'A changed what B could do.' }],
  }

  it('requires two different events, a type and an explanation', () => {
    expect(checkLink(web, { from: 'a', to: 'a', type: 'direct', reason: ' ', source: '' }))
      .toEqual({ to: expect.stringMatching(/different/), reason: expect.any(String) })
    expect(checkLink(web, { from: 'a', to: 'b', type: 'trigger', reason: 'Again', source: '' }).form).toMatch(/already/)
    expect(checkLink(web, { from: 'b', to: 'a', type: 'condition', reason: 'Feedback', source: '' })).toEqual({})
  })
})

describe('JSON import', () => {
  it('builds a web from events only, with no arrows', () => {
    const result = parseWeb(JSON.stringify({ events: [{ id: '1', title: 'Stamp Act', date: '1765-03-22' }, { id: '2', title: 'Boston Massacre' }] }))
    expect(result.errors).toBeUndefined()
    expect(result.web).toEqual({
      title: 'Imported web',
      events: [{ id: '1', title: 'Stamp Act', date: '1765-03-22' }, { id: '2', title: 'Boston Massacre', date: '?' }],
      links: [],
    })
  })

  it('keeps supplied explanations and ignores unknown fields', () => {
    const result = parseWeb(JSON.stringify({
      title: 'Revolution', preset: { evil: true },
      events: [{ id: 'tea', title: 'Tea Act', date: '1773-05-10', image: 'https://x' }, { id: 'party', title: 'Boston Tea Party', date: '1773-12-16' }],
      links: [{ from: 'tea', to: 'party', type: 'trigger', reason: 'Colonists protested the tea tax.', source: 'https://www.loc.gov/' }],
    }))
    expect(result.web?.preset).toBeUndefined()
    expect(result.web?.events[0]).not.toHaveProperty('image')
    expect(result.web?.links).toEqual([{ from: 'tea', to: 'party', type: 'trigger', reason: 'Colonists protested the tea tax.', source: 'https://www.loc.gov/' }])
  })

  it('explains every problem instead of loading a broken web', () => {
    const result = parseWeb(JSON.stringify({
      events: [{ id: 'a', title: 'A', date: '1914-02-30' }, { id: 'a', title: 'Again' }, { id: 'b', title: '' }],
      links: [
        { from: 'a', to: 'missing', type: 'direct', reason: 'x' },
        { from: 'a', to: 'a', type: 'direct', reason: 'x' },
        { from: 'a', to: 'b', type: 'cause', reason: '' },
      ],
    }))
    expect(result.web).toBeUndefined()
    const text = result.errors!.join('\n')
    for (const message of ['day', 'Duplicate id "a"', 'title', 'missing', 'different', 'type', 'explanation']) {
      expect(text).toContain(message)
    }
  })

  it('rejects invalid JSON, empty webs, oversize webs and duplicate links', () => {
    expect(parseWeb('{').errors![0]).toMatch(/JSON/)
    expect(parseWeb('[]').errors![0]).toMatch(/object/)
    expect(parseWeb('{"events": []}').errors![0]).toMatch(/at least one/)
    const many = Array.from({ length: 51 }, (_, i) => ({ id: `e${i}`, title: `E${i}` }))
    expect(parseWeb(JSON.stringify({ events: many })).errors![0]).toMatch(/50/)
    const twice = { from: 'a', to: 'b', type: 'direct', reason: 'Because.' }
    expect(parseWeb(JSON.stringify({ events: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }], links: [twice, twice] })).errors![0]).toMatch(/already/)
  })

  it('accepts the built-in example data', () => {
    const { preset, ...plain } = example
    expect(preset).toBeDefined()
    expect(parseWeb(JSON.stringify(plain)).errors).toBeUndefined()
  })
})

describe('editing a link', () => {
  const web = {
    title: 'T',
    events: [{ id: 'a', title: 'A', date: '1900' }, { id: 'b', title: 'B', date: '1901' }, { id: 'c', title: 'C', date: '1902' }],
    links: [{ from: 'a', to: 'b', type: 'direct' as const, reason: 'R' }, { from: 'b', to: 'c', type: 'direct' as const, reason: 'R' }],
  }
  it('is not a duplicate of itself, but still can’t take over another pair', () => {
    expect(checkLink(web, { from: 'a', to: 'b', type: 'trigger', reason: 'New reason', source: '' }, 'a>b')).toEqual({})
    expect(checkLink(web, { from: 'b', to: 'c', type: 'trigger', reason: 'New reason', source: '' }, 'a>b').form).toMatch(/already/)
  })
})
