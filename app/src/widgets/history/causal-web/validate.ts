import { linkKey, relationships, type Connection, type CwEvent, type Relationship, type Web } from './model'

export const LIMITS = { events: 50, title: 60, description: 300, webTitle: 80 }

/* ---------- Dates ----------
   Accepted: 1914 · 1914-06 · 1914-06-28 · c. 1898 · 500 BCE · ? (unknown).
   Years are stored as written; for comparisons 1 BCE is year 0, 2 BCE is -1. */

interface DateParts { year: number; month?: number; day?: number; approx: boolean; bce: boolean }

const FORMAT_HINT = 'Use 1914, 1914-06, 1914-06-28, c. 1898, 500 BCE, or ? if unknown.'
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function daysIn(year: number, month: number) {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
}

function parseParts(text: string): DateParts | string {
  const bce = /^(c\.\s*)?(\d{1,4})\s*BCE$/i.exec(text)
  const ce = /^(c\.\s*)?(\d{1,4})(?:-(\d{2})(?:-(\d{2}))?)?(?:\s*CE)?$/i.exec(text)
  const match = bce ?? ce
  if (!match) return FORMAT_HINT
  const year = Number(match[2])
  if (year === 0) return 'There is no year 0. Use 1 BCE or 1 CE.'
  const parts: DateParts = { year, approx: Boolean(match[1]), bce: Boolean(bce) }
  if (!bce && match[3]) {
    parts.month = Number(match[3])
    if (parts.month < 1 || parts.month > 12) return 'The month must be between 01 and 12.'
  }
  if (!bce && match[4]) {
    parts.day = Number(match[4])
    if (parts.day < 1 || parts.day > daysIn(year, parts.month!)) return 'That day doesn’t exist in that month.'
  }
  return parts
}

export function readDate(text: string): { error?: string } {
  const value = text.trim()
  if (value === '') return { error: 'Enter a date, or ? if unknown.' }
  if (value === '?') return {}
  const parts = parseParts(value)
  return typeof parts === 'string' ? { error: parts } : {}
}

// Earliest and latest moments a date could mean, as comparable tuples.
function bounds(parts: DateParts) {
  const year = parts.bce ? 1 - parts.year : parts.year
  return {
    start: [year, parts.month ?? 1, parts.day ?? 1],
    end: [year, parts.month ?? 12, parts.day ?? 31],
  }
}

const before = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

function formatOne(text: string) {
  if (text === '?') return 'Unknown date'
  const parts = parseParts(text)
  if (typeof parts === 'string') return text
  const prefix = parts.approx ? 'c. ' : ''
  if (parts.bce) return `${prefix}${parts.year} BCE`
  if (parts.day) return `${prefix}${MONTHS[parts.month! - 1]} ${parts.day}, ${parts.year}`
  if (parts.month) return `${prefix}${MONTHS[parts.month - 1]} ${parts.year}`
  return `${prefix}${parts.year}`
}

export function formatRange(date: string, end?: string) {
  return end ? `${formatOne(date)} – ${formatOne(end)}` : formatOne(date)
}

// Short form for timeline labels: Jun 28, 1914 · Jun 1914 · c. 1898 · 500 BCE.
export function shortDate(text: string) {
  if (text === '?') return 'Unknown'
  const parts = parseParts(text)
  if (typeof parts === 'string') return text
  const prefix = parts.approx ? 'c. ' : ''
  const month = parts.month ? MONTHS[parts.month - 1].slice(0, 3) : ''
  if (parts.bce) return `${prefix}${parts.year} BCE`
  if (parts.day) return `${prefix}${month} ${parts.day}, ${parts.year}`
  if (parts.month) return `${prefix}${month} ${parts.year}`
  return `${prefix}${parts.year}`
}

/* Sort key for a single date, or null when it is unknown. Missing parts count
   as 0, so a less precise date comes first within its period (1914, then
   1914-06, then 1914-06-28). “c.” doesn’t change the order. 1 BCE is year 0,
   so it sits immediately before 1 CE. */
export function dateKey(text: string): [number, number, number] | null {
  const value = text.trim()
  if (value === '?') return null
  const parts = parseParts(value)
  if (typeof parts === 'string') return null
  return [parts.bce ? 1 - parts.year : parts.year, parts.month ?? 0, parts.day ?? 0]
}

/* Earliest start and latest end an event could cover, or null when its date is
   unknown. `approx` marks a “c.” date, whose edges are uncertain. */
export function spanOf(event: { date: string; end?: string }) {
  const start = parseParts(event.date.trim())
  if (typeof start === 'string') return null
  const finish = event.end ? parseParts(event.end.trim()) : start
  if (typeof finish === 'string') return null
  return { start: bounds(start).start, end: bounds(finish).end, approx: start.approx || finish.approx }
}

// True only when `a` ends before `b` could have started.
export const endsBefore = (a: NonNullable<ReturnType<typeof spanOf>>, b: NonNullable<ReturnType<typeof spanOf>>) => before(a.end, b.start) < 0

/* ---------- Events ---------- */

export interface EventInput { title: string; date: string; end: string; description: string; source: string }
export type EventErrors = Partial<Record<keyof EventInput, string>>
export const emptyEvent: EventInput = { title: '', date: '', end: '', description: '', source: '' }

export const inputOf = (event: CwEvent): EventInput => ({
  title: event.title, date: event.date, end: event.end ?? '', description: event.description ?? '', source: event.source ?? '',
})

function checkSource(source: string) {
  if (!source.trim()) return undefined
  try {
    const url = new URL(source.trim())
    if (url.protocol === 'http:' || url.protocol === 'https:') return undefined
  } catch { /* reported below */ }
  return 'Use a full web address starting with https://'
}

export function checkEvent(input: EventInput): EventErrors {
  const errors: EventErrors = {}
  const title = input.title.trim()
  if (!title) errors.title = 'Enter a title.'
  else if (title.length > LIMITS.title) errors.title = `Keep the title to ${LIMITS.title} characters.`

  const date = readDate(input.date)
  if (date.error) errors.date = date.error
  const end = input.end.trim()
  if (end) {
    const endDate = readDate(end)
    if (endDate.error || end === '?') errors.end = endDate.error ?? 'Leave the end date blank if it is unknown.'
    else if (!date.error && input.date.trim() !== '?') {
      const start = parseParts(input.date.trim()) as DateParts
      const finish = parseParts(end) as DateParts
      if (before(bounds(finish).end, bounds(start).start) < 0) errors.end = 'The end date is before the start date.'
    }
  }
  if (input.description.trim().length > LIMITS.description) errors.description = `Keep the description to ${LIMITS.description} characters.`
  const source = checkSource(input.source)
  if (source) errors.source = source
  return errors
}

function uniqueId(title: string, events: CwEvent[]) {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'event'
  const taken = new Set(events.map(event => event.id))
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

// Assumes checkEvent passed.
export function makeEvent(input: EventInput, events: CwEvent[]): CwEvent {
  const event: CwEvent = { id: uniqueId(input.title.trim(), events), title: input.title.trim(), date: input.date.trim() }
  if (input.end.trim()) event.end = input.end.trim()
  if (input.description.trim()) event.description = input.description.trim()
  if (input.source.trim()) event.source = input.source.trim()
  return event
}

/* ---------- Links ---------- */

export interface LinkInput { from: string; to: string; type: Relationship | ''; reason: string; source: string }
export type LinkErrors = Partial<Record<keyof LinkInput | 'form', string>>

export const linkInputOf = (link: Connection): LinkInput => ({ from: link.from, to: link.to, type: link.type, reason: link.reason, source: link.source ?? '' })

// `editing` is the key of the link being changed, so it isn't a duplicate of itself.
export function checkLink(web: Web, input: LinkInput, editing?: string): LinkErrors {
  const errors: LinkErrors = {}
  const ids = new Set(web.events.map(event => event.id))
  if (!input.from) errors.from = 'Choose the cause.'
  else if (!ids.has(input.from)) errors.from = `“${input.from}” isn’t an event in this web.`
  if (!input.to) errors.to = 'Choose the effect.'
  else if (!ids.has(input.to)) errors.to = `“${input.to}” isn’t an event in this web.`
  else if (input.to === input.from) errors.to = 'Choose two different events.'
  if (!relationships.includes(input.type as Relationship)) errors.type = 'The type must be direct, trigger or condition.'
  if (!input.reason.trim()) errors.reason = 'Write an explanation: how did the cause change what someone wanted, could do, or chose?'
  const source = checkSource(input.source)
  if (source) errors.source = source
  if (!errors.from && !errors.to && web.links.some(link => link.from === input.from && link.to === input.to && linkKey(link) !== editing)) {
    errors.form = 'This link already exists. Each cause → effect pair can have one explanation.'
  }
  return errors
}

export function makeLink(input: LinkInput): Connection {
  const link: Connection = { from: input.from, to: input.to, type: input.type as Relationship, reason: input.reason.trim() }
  if (input.source.trim()) link.source = input.source.trim()
  return link
}

/* ---------- Whole webs (import and saved drafts) ---------- */

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

export function validateWeb(data: unknown): { web?: Web; errors?: string[] } {
  if (!isObject(data) || !Array.isArray(data.events)) return { errors: ['The file must contain a JSON object with an "events" list.'] }
  if (data.events.length === 0) return { errors: ['Add at least one event.'] }
  if (data.events.length > LIMITS.events) return { errors: [`A web can have at most ${LIMITS.events} events; this one has ${data.events.length}.`] }

  const errors: string[] = []
  const web: Web = { title: text(data.title).trim().slice(0, LIMITS.webTitle) || 'Imported web', events: [], links: [] }
  const seen = new Set<string>()

  data.events.forEach((raw, i) => {
    const where = `Event ${i + 1}${isObject(raw) && text(raw.title).trim() ? ` (“${text(raw.title).trim()}”)` : ''}`
    if (!isObject(raw)) return errors.push(`${where}: must be an object.`)
    const id = text(raw.id).trim()
    if (!id) errors.push(`${where}: needs an "id".`)
    else if (seen.has(id)) errors.push(`${where}: Duplicate id "${id}".`)
    seen.add(id)
    const input = { title: text(raw.title), date: raw.date === undefined ? '?' : text(raw.date), end: text(raw.end), description: text(raw.description), source: text(raw.source) }
    for (const message of Object.values(checkEvent(input))) errors.push(`${where}: ${message}`)
    const event = makeEvent(input, [])
    web.events.push({ ...event, id })
  })

  const rawLinks = data.links ?? []
  if (!Array.isArray(rawLinks)) errors.push('"links" must be a list.')
  else rawLinks.forEach((raw, i) => {
    if (!isObject(raw)) return errors.push(`Link ${i + 1}: must be an object.`)
    const input: LinkInput = { from: text(raw.from), to: text(raw.to), type: text(raw.type) as Relationship, reason: text(raw.reason), source: text(raw.source) }
    const problems = checkLink(web, input)
    for (const message of Object.values(problems)) errors.push(`Link ${i + 1}: ${message}`)
    if (Object.keys(problems).length === 0) web.links.push(makeLink(input))
  })

  return errors.length ? { errors } : { web }
}

export function parseWeb(json: string) {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch (error) {
    return { errors: [`This isn’t valid JSON: ${(error as Error).message}`] }
  }
  return validateWeb(data)
}