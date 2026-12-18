import type { CwEvent, Web } from './model'
import { dateKey } from './validate'

/* The timeline replays events in date order. It only decides which events are
   on the board; it never adds a link. An arrow appears once both of its events
   have appeared, and only because someone wrote it. */

type Key = [number, number, number]
const compareKeys = (a: Key, b: Key) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

// By start, then end (an event without one ends when it starts). 0 means a tie.
export function compareDates(a: CwEvent, b: CwEvent) {
  const startA = dateKey(a.date)
  const startB = dateKey(b.date)
  if (!startA || !startB) return 0
  return compareKeys(startA, startB) || compareKeys((a.end && dateKey(a.end)) || startA, (b.end && dateKey(b.end)) || startB)
}

export interface Chronology {
  dated: CwEvent[] // date order; ties keep the order the web lists them
  unknown: CwEvent[] // kept apart, never placed at a guessed date
}

export function chronology(events: CwEvent[]): Chronology {
  const dated = events.filter(event => dateKey(event.date))
  const unknown = events.filter(event => !dateKey(event.date))
  // Array sort is stable, so the web’s own order settles ties.
  return { dated: [...dated].sort(compareDates), unknown }
}

/* Slider steps are events, not equal stretches of time: one per dated event,
   plus a final All dates step when some dates are unknown. The last step
   always means All dates. */
export function lastStep(time: Chronology) {
  return Math.max(0, time.dated.length - 1 + (time.unknown.length ? 1 : 0))
}

// `through` is the newest event on the board, or null for All dates.
export function stepOf(time: Chronology, through: string | null) {
  const index = through === null ? -1 : time.dated.findIndex(event => event.id === through)
  return index < 0 ? lastStep(time) : index
}

export function throughAt(time: Chronology, step: number): string | null {
  return step >= lastStep(time) ? null : time.dated[Math.max(0, step)]?.id ?? null
}

// The events on the board, or null when every event is shown.
export function revealed(time: Chronology, through: string | null): Set<string> | null {
  const step = stepOf(time, through)
  if (step >= lastStep(time)) return null
  return new Set(time.dated.slice(0, step + 1).map(event => event.id))
}

// The step that first shows an event: its own place, or All dates if its date is unknown.
export function stepFor(time: Chronology, id: string) {
  const index = time.dated.findIndex(event => event.id === id)
  return index < 0 ? lastStep(time) : index
}

// Neighbors in date order that share the same dates, so their order is a choice.
export function ties(time: Chronology, index: number) {
  const event = time.dated[index]
  const before = time.dated[index - 1]
  const after = time.dated[index + 1]
  return {
    up: Boolean(before && compareDates(before, event) === 0),
    down: Boolean(after && compareDates(event, after) === 0),
  }
}

// Swap an event with its tied neighbor. Only the listed order changes; no date or link does.
export function moveTie(web: Web, id: string, direction: -1 | 1): Web | null {
  const time = chronology(web.events)
  const index = time.dated.findIndex(event => event.id === id)
  const other = time.dated[index + direction]
  if (index < 0 || !other || compareDates(time.dated[index], other) !== 0) return null
  const events = [...web.events]
  const a = events.findIndex(event => event.id === id)
  const b = events.findIndex(event => event.id === other.id)
  ;[events[a], events[b]] = [events[b], events[a]]
  return { ...web, events }
}
