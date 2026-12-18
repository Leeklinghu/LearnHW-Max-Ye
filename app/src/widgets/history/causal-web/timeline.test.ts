import { describe, expect, it } from 'vitest'
import { viewOf } from './explore'
import { example, type CwEvent } from './model'
import { chronology, compareDates, lastStep, moveTie, revealed, stepFor, stepOf, throughAt, ties } from './timeline'
import { dateKey, shortDate } from './validate'

const ev = (id: string, date: string, end?: string): CwEvent => (end ? { id, title: id, date, end } : { id, title: id, date })
const order = (events: CwEvent[]) => chronology(events).dated.map(event => event.id)

describe('date order', () => {
  it('puts a less precise date first within its period', () => {
    expect(order([ev('day', '1914-06-28'), ev('month', '1914-06'), ev('year', '1914'), ev('earlier', '1913-12-31'), ev('jan1', '1914-01-01')]))
      .toEqual(['earlier', 'year', 'jan1', 'month', 'day'])
  })

  it('ignores “c.” and orders BCE before CE, with 1 BCE right before 1 CE', () => {
    expect(order([ev('exact', '1898'), ev('approx', 'c. 1898'), ev('ce1', '1 CE'), ev('bce1', '1 BCE'), ev('bce500', '500 BCE'), ev('bce44', 'c. 44 BCE')]))
      .toEqual(['bce500', 'bce44', 'bce1', 'ce1', 'exact', 'approx'])
    expect(compareDates(ev('a', 'c. 1898'), ev('b', '1898'))).toBe(0)
    expect(dateKey('1 BCE')).toEqual([0, 0, 0])
  })

  it('breaks start ties by end date, then by the order the web lists them', () => {
    expect(order([ev('long', '1914', '1918'), ev('short', '1914', '1915'), ev('point', '1914')])).toEqual(['point', 'short', 'long'])
    expect(order([ev('b', '1914-08-04'), ev('a', '1914-08-04')])).toEqual(['b', 'a'])
  })

  it('keeps unknown dates apart instead of guessing', () => {
    const time = chronology([ev('x', '?'), ev('y', '1914'), ev('z', '?')])
    expect(time.dated.map(event => event.id)).toEqual(['y'])
    expect(time.unknown.map(event => event.id)).toEqual(['x', 'z'])
  })

  it('orders the WWI example and lists Belgium before Britain on the same day', () => {
    expect(order(example.events)).toEqual([
      'alliances', 'armsRace', 'titanic', 'sarajevo', 'backing', 'ultimatum', 'reply', 'serbia', 'mobilization', 'russia', 'france', 'belgium', 'britain',
    ])
  })

  it('formats short timeline labels', () => {
    expect(shortDate('1914-06-28')).toBe('Jun 28, 1914')
    expect(shortDate('1914-06')).toBe('Jun 1914')
    expect(shortDate('c. 1898')).toBe('c. 1898')
    expect(shortDate('500 BCE')).toBe('500 BCE')
    expect(shortDate('?')).toBe('Unknown')
  })
})

describe('timeline steps', () => {
  const time = chronology(example.events)

  it('has one step per event, and the last step is All dates', () => {
    expect(lastStep(time)).toBe(12)
    expect(throughAt(time, 12)).toBeNull()
    expect(revealed(time, null)).toBeNull()
    expect(stepOf(time, null)).toBe(12)
    expect(stepOf(time, 'titanic')).toBe(2)
  })

  it('adds an extra All dates step for undated events', () => {
    const mixed = chronology([ev('a', '1900'), ev('b', '1901'), ev('u', '?')])
    expect(lastStep(mixed)).toBe(2)
    expect([...revealed(mixed, throughAt(mixed, 1))!]).toEqual(['a', 'b'])
    expect(revealed(mixed, throughAt(mixed, 2))).toBeNull()
    expect(stepFor(mixed, 'u')).toBe(2)
    expect(lastStep(chronology([ev('u', '?')]))).toBe(0)
  })

  it('draws no arrow until both of its events have appeared', () => {
    const atTitanic = viewOf(example, 'titanic', null, { kind: 'none' }, revealed(time, 'titanic'))
    expect(atTitanic.visible.size).toBe(3)
    expect(atTitanic.visibleLinks.size).toBe(0)

    const atSarajevo = viewOf(example, 'sarajevo', null, { kind: 'none' }, revealed(time, 'sarajevo'))
    expect(atSarajevo.visibleLinks.size).toBe(0)

    const atBacking = viewOf(example, 'backing', null, { kind: 'none' }, revealed(time, 'backing'))
    expect([...atBacking.visibleLinks].sort()).toEqual(['alliances>backing', 'sarajevo>backing'])

    // Belgium is on the board, Britain isn’t yet, so the trigger between them waits.
    const atBelgium = viewOf(example, 'belgium', null, { kind: 'none' }, revealed(time, 'belgium'))
    expect(atBelgium.visible.has('britain')).toBe(false)
    expect(atBelgium.visibleLinks.has('belgium>britain')).toBe(false)
    expect(atBelgium.visibleLinks.size).toBe(15)

    expect(viewOf(example, 'britain', null, { kind: 'none' }, revealed(time, null)).visibleLinks.size).toBe(17)
  })

  it('explores only what is on the board', () => {
    const shown = revealed(time, 'ultimatum')
    const focus = viewOf(example, 'sarajevo', null, { kind: 'focus', steps: 9 }, shown)
    expect([...focus.visible].sort()).toEqual(['alliances', 'backing', 'sarajevo', 'ultimatum'])
  })
})

describe('reordering ties', () => {
  const web = { title: 'Ties', events: [ev('b', '1914-08-04'), ev('x', '1900'), ev('a', '1914-08-04'), ev('c', '1914-08-05')], links: [] }

  it('knows which neighbors share a date', () => {
    const time = chronology(web.events)
    expect(time.dated.map(event => event.id)).toEqual(['x', 'b', 'a', 'c'])
    expect(ties(time, 1)).toEqual({ up: false, down: true })
    expect(ties(time, 2)).toEqual({ up: true, down: false })
  })

  it('swaps only tied events and changes nothing else', () => {
    const moved = moveTie(web, 'a', -1)!
    expect(order(moved.events)).toEqual(['x', 'a', 'b', 'c'])
    expect(moved.events.map(event => event.date).sort()).toEqual(web.events.map(event => event.date).sort())
    expect(moveTie(web, 'a', 1)).toBeNull()
    expect(moveTie(web, 'b', -1)).toBeNull()
  })
})
