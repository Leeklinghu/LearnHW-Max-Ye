import { describe, expect, it } from 'vitest'
import { distances, linksOfType, maxSteps, neighborhood, searchEvents, shortestPath, traceLayers, viewOf } from './explore'
import { example, linkKey, type Connection } from './model'

const links = example.links
const ids = (set: Iterable<string>) => [...set].sort()

describe('Focus', () => {
  it('shows Sarajevo and its two neighbors, then six events after +1 step', () => {
    expect(ids(neighborhood(links, 'sarajevo', 1))).toEqual(['backing', 'sarajevo', 'ultimatum'])
    expect(ids(neighborhood(links, 'sarajevo', 2))).toEqual(['alliances', 'backing', 'reply', 'sarajevo', 'serbia', 'ultimatum'])
  })

  it('keeps an unlinked event alone and knows when there is nothing more to expand', () => {
    expect(ids(neighborhood(links, 'titanic', 3))).toEqual(['titanic'])
    expect(maxSteps(links, 'titanic')).toBe(0)
    expect(neighborhood(links, 'sarajevo', maxSteps(links, 'sarajevo')).size).toBe(12)
  })

  it('draws only the links between focused events', () => {
    const view = viewOf(example, 'sarajevo', null, { kind: 'focus', steps: 1 })
    expect(view.visible.size).toBe(3)
    expect(ids(view.visibleLinks)).toEqual(['backing>ultimatum', 'sarajevo>backing', 'sarajevo>ultimatum'])
  })
})

describe('Path', () => {
  it('finds a seven-link path from Sarajevo to Britain enters, following the arrows', () => {
    const path = shortestPath(links, 'sarajevo', 'britain')!
    expect(path).toHaveLength(7)
    expect(path[0].from).toBe('sarajevo')
    expect(path.at(-1)!.to).toBe('britain')
    path.slice(1).forEach((link, i) => expect(link.from).toBe(path[i].to))
  })

  it('finds no path from the Titanic, and none backward against the arrows', () => {
    expect(shortestPath(links, 'titanic', 'britain')).toBeNull()
    expect(shortestPath(links, 'britain', 'sarajevo')).toBeNull()
  })

  it('respects the relationship filter', () => {
    expect(shortestPath(linksOfType(example, 'direct'), 'sarajevo', 'britain')).toBeNull()
    expect(shortestPath(linksOfType(example, 'direct'), 'backing', 'belgium')).toHaveLength(5)
  })
})

describe('Trace', () => {
  it('lists the causes of Britain entering layer by layer, each with the arrow that reached it', () => {
    const layers = traceLayers(links, 'britain', 'in')
    expect(layers[0].map(step => step.id).sort()).toEqual(['armsRace', 'belgium'])
    for (const step of layers[0]) expect(step.via.to).toBe('britain')
    expect(layers[1].map(step => step.id)).toEqual(['france'])
    const reached = layers.flat().map(step => step.id)
    expect(new Set(reached).size).toBe(reached.length)
    expect(reached).not.toContain('titanic')
  })

  it('visits each event once in a cycle', () => {
    const cycle: Connection[] = [
      { from: 'a', to: 'b', type: 'direct', reason: 'x' },
      { from: 'b', to: 'c', type: 'direct', reason: 'x' },
      { from: 'c', to: 'a', type: 'direct', reason: 'x' },
    ]
    expect(traceLayers(cycle, 'a', 'out').map(layer => layer.map(step => step.id))).toEqual([['b'], ['c']])
    expect(distances(cycle, 'a', 'in').get('b')).toBe(2)
  })

  it('emphasizes only the steps shown so far', () => {
    const view = viewOf(example, 'sarajevo', null, { kind: 'trace', direction: 'out', shown: 1 })
    expect(ids(view.lit!)).toEqual(['backing', 'sarajevo', 'ultimatum'])
    expect(view.visible.size).toBe(13)
  })
})

describe('Search', () => {
  it('matches titles, captions, written or formatted dates and descriptions', () => {
    const find = (query: string) => searchEvents(example.events, query).map(event => event.id)
    expect(find('serbia')).toEqual(expect.arrayContaining(['ultimatum', 'reply', 'serbia']))
    expect(find('1914-08')).toEqual(['russia', 'belgium', 'britain', 'france'])
    expect(find('August 4')).toEqual(['belgium', 'britain'])
    expect(find('blank cheque')).toEqual(['backing'])
    expect(find('  ')).toHaveLength(13)
    expect(find('zeppelin')).toEqual([])
  })
})

describe('Filter', () => {
  it('keeps every event but dims those without a link of the chosen type', () => {
    const view = viewOf(example, 'britain', 'trigger', { kind: 'none' })
    expect(view.visible.size).toBe(13)
    expect(view.visibleLinks.size).toBe(example.links.filter(link => link.type === 'trigger').length)
    expect(view.lit!.has('belgium')).toBe(true)
    expect(view.lit!.has('armsRace')).toBe(false)
    expect(view.visibleLinks.has(linkKey({ from: 'armsRace', to: 'britain' }))).toBe(false)
  })
})
