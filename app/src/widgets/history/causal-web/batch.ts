import type { CwEvent, Web } from './model'
import { duplicateWarning } from './reasoning'
import { LIMITS, checkEvent, emptyEvent, makeEvent } from './validate'

/* Batch entry: one event per line as `time | title`, for example
   `1914-06-28 | Assassination in Sarajevo`. Blank lines are skipped.
   Nothing is saved until every line is valid. */

export interface BatchRow { line: number; date: string; title: string; error?: string; warning?: string }
export interface Batch { rows: BatchRow[]; events: CwEvent[]; errors: number; tooMany?: string }

export function parseBatch(text: string, web: Web): Batch {
  const rows: BatchRow[] = []
  const events: CwEvent[] = []
  text.split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim()) return
    const bar = raw.indexOf('|')
    if (bar < 0) {
      rows.push({ line: i + 1, date: '', title: raw.trim(), error: 'Put a | between the date and the title, like 1914-06-28 | Sarajevo.' })
      return
    }
    const date = raw.slice(0, bar).trim()
    const title = raw.slice(bar + 1).trim()
    const input = { ...emptyEvent, date, title }
    const problems = checkEvent(input)
    const row: BatchRow = { line: i + 1, date, title }
    if (Object.keys(problems).length) {
      row.error = [problems.date, problems.title].filter(Boolean).join(' ')
    } else {
      const sofar = { ...web, events: [...web.events, ...events] }
      row.warning = duplicateWarning(sofar, input)?.text
      events.push(makeEvent(input, sofar.events))
    }
    rows.push(row)
  })
  const room = LIMITS.events - web.events.length
  const tooMany = rows.length > room
    ? `This web has room for ${room} more ${room === 1 ? 'event' : 'events'} (up to ${LIMITS.events}). Remove ${rows.length - room} ${rows.length - room === 1 ? 'line' : 'lines'}.`
    : undefined
  return { rows, events, errors: rows.filter(row => row.error).length, tooMany }
}
