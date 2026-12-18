import { linkKey, type Connection, type CwEvent, type Relationship, type Web } from './model'
import { formatRange } from './validate'

/* Graph exploration. Everything here follows the arrows the author wrote;
   nothing is inferred from dates or positions. */

export type Direction = 'out' | 'in' | 'both'

// Links of one type, or all of them when no filter is chosen.
export function linksOfType(web: Web, type: Relationship | null) {
  return type ? web.links.filter(link => link.type === type) : web.links
}

// Breadth-first steps from `start`. Each event is reached once, so cycles end.
export function distances(links: Connection[], start: string, direction: Direction = 'both') {
  const result = new Map([[start, 0]])
  const queue = [start]
  for (const id of queue) {
    for (const link of links) {
      const next = link.from === id && direction !== 'in' ? link.to : link.to === id && direction !== 'out' ? link.from : null
      if (next !== null && !result.has(next)) {
        result.set(next, result.get(id)! + 1)
        queue.push(next)
      }
    }
  }
  return result
}

// Focus: the event plus everything within `steps` links in either direction.
export function neighborhood(links: Connection[], start: string, steps: number) {
  const reached = distances(links, start, 'both')
  return new Set([...reached].filter(([, d]) => d <= steps).map(([id]) => id))
}

// How many +1 steps can still reveal something new.
export function maxSteps(links: Connection[], start: string) {
  return Math.max(0, ...distances(links, start, 'both').values())
}

export interface TraceStep { id: string; via: Connection }

// Trace: successive layers of effects (out) or causes (in). The `via` link is the
// arrow that first reached each event from the previous layer.
export function traceLayers(links: Connection[], start: string, direction: 'out' | 'in'): TraceStep[][] {
  const depth = distances(links, start, direction)
  const layers: TraceStep[][] = []
  for (const [id, d] of depth) {
    if (d === 0) continue
    const via = links.find(link => direction === 'out'
      ? link.to === id && depth.get(link.from) === d - 1
      : link.from === id && depth.get(link.to) === d - 1)!
    ;(layers[d - 1] ??= []).push({ id, via })
  }
  return layers
}

// Path: one shortest chain of arrows from `from` to `to`, or null if none exists.
export function shortestPath(links: Connection[], from: string, to: string): Connection[] | null {
  if (from === to) return []
  const arrived = new Map<string, Connection | null>([[from, null]])
  const queue = [from]
  for (const id of queue) {
    for (const link of links) {
      if (link.from !== id || arrived.has(link.to)) continue
      arrived.set(link.to, link)
      if (link.to === to) {
        const path: Connection[] = []
        for (let step = arrived.get(to); step; step = arrived.get(step.from)) path.unshift(step)
        return path
      }
      queue.push(link.to)
    }
  }
  return null
}

// Search titles, captions, written and formatted dates, and descriptions for the
// typed phrase, so “August 4” doesn’t also match “August 1, 1914”.
export function searchEvents(events: CwEvent[], query: string) {
  const phrase = query.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!phrase) return events
  return events.filter(event => [event.title, event.label, event.date, event.end, formatRange(event.date, event.end), event.description]
    .some(text => text?.toLowerCase().replace(/\s+/g, ' ').includes(phrase)))
}

export type Exploration =
  | { kind: 'none' }
  | { kind: 'focus'; steps: number }
  | { kind: 'trace'; direction: 'out' | 'in'; shown: number }
  | { kind: 'picking' }
  | { kind: 'path'; to: string; links: Connection[] | null }

export interface View {
  links: Connection[] // usable under the current filter
  visible: Set<string> // events drawn at all
  visibleLinks: Set<string>
  lit: Set<string> | null // events to emphasize; null means the normal hover/selection rule
  litLinks: Set<string> | null
}

// What the canvas should draw and emphasize for the current exploration.
// `shown` limits the board to events the timeline has reached (null = all);
// a link is usable only once both of its events are shown.
export function viewOf(web: Web, selected: string, filter: Relationship | null, mode: Exploration, shown: Set<string> | null = null): View {
  const links = linksOfType(web, filter).filter(link => !shown || (shown.has(link.from) && shown.has(link.to)))
  const all = shown ?? new Set(web.events.map(event => event.id))
  let visible = all
  let lit: Set<string> | null = null
  let litLinks: Set<string> | null = null

  if (filter) {
    lit = new Set([selected, ...links.flatMap(link => [link.from, link.to])])
  }
  if (mode.kind === 'focus') {
    visible = neighborhood(links, selected, mode.steps)
    lit = null
  } else if (mode.kind === 'trace') {
    const layers = traceLayers(links, selected, mode.direction).slice(0, mode.shown)
    lit = new Set([selected, ...layers.flat().map(step => step.id)])
    litLinks = new Set(layers.flat().map(step => linkKey(step.via)))
  } else if (mode.kind === 'path') {
    lit = new Set([selected, mode.to, ...(mode.links ?? []).map(link => link.to)])
    litLinks = new Set((mode.links ?? []).map(linkKey))
  }
  const visibleLinks = new Set(links.filter(link => visible.has(link.from) && visible.has(link.to)).map(linkKey))
  return { links, visible, visibleLinks, lit, litLinks }
}
