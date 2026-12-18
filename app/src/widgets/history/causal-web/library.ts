import type { Orientation, Positions, SavedPositions } from './layout'
import { example, pictureName, pictures, type CwEvent, type Web } from './model'
import { LIMITS, validateWeb } from './validate'

/* Every web a student saves lives in one localStorage entry, so a refresh
   reopens the web they had open. Phase 1 kept a single draft under
   DRAFT_KEY; it is read once into the library and then left alone. */

export const LIBRARY_KEY = 'learnhw.causal-web.library'
export const DRAFT_KEY = 'learnhw.causal-web.draft'
const VERSION = 2
const FAILED = 'Couldn’t save in this browser. Your changes will be lost when you leave this page.'

export interface SavedWeb {
  id: string
  web: Web
  selected: string
  positions?: SavedPositions // only events the student moved, in layout units per orientation
  created: string
  updated: string
  fromExample?: boolean // keeps the example’s hand-made layout and pictures
}

export interface Library { webs: SavedWeb[]; current: string | null }

export function browserStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined // blocked by privacy settings
  }
}

export function newId() {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `web-${random}`
}

export function newSavedWeb(web: Web, options: { selected?: string; positions?: SavedPositions; fromExample?: boolean } = {}): SavedWeb {
  const now = new Date().toISOString()
  const saved: SavedWeb = { id: newId(), web, selected: options.selected ?? web.events[0].id, created: now, updated: now }
  if (options.positions && Object.keys(options.positions).length) saved.positions = options.positions
  if (options.fromExample) saved.fromExample = true
  return saved
}

// The example as an editable web of the student's own. The original never changes.
export function copyOfExample(title = `${example.title} (my copy)`): Web {
  return { ...example, title, events: example.events.map(event => ({ ...event })), links: example.links.map(link => ({ ...link })) }
}

export function duplicate(saved: SavedWeb): SavedWeb {
  const title = `${saved.web.title} (copy)`.slice(0, LIMITS.webTitle)
  const web = { ...saved.web, title, events: saved.web.events.map(event => ({ ...event })), links: saved.web.links.map(link => ({ ...link })) }
  return newSavedWeb(web, { selected: saved.selected, positions: structuredClone(saved.positions), fromExample: saved.fromExample })
}

/* ---------- Saving ---------- */

// Pictures are stored by name; the example's layout is reattached on load.
function storedWeb({ title, events, links }: Web) {
  return {
    title,
    links,
    events: events.map(({ image, ...event }) => {
      const picture = image ? pictureName(image) : undefined
      return picture ? { ...event, picture } : event
    }),
  }
}

export function saveLibrary(storage: Pick<Storage, 'setItem'> | undefined, library: Library): string | null {
  if (!storage) return FAILED
  try {
    const webs = library.webs.map(saved => ({ ...saved, web: storedWeb(saved.web) }))
    storage.setItem(LIBRARY_KEY, JSON.stringify({ version: VERSION, current: library.current, webs }))
    return null
  } catch {
    return FAILED
  }
}

/* ---------- Loading ----------
   Each web is checked on its own: a damaged one is dropped, the rest load. */

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown, max: number) => (typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : undefined)
const webAddress = (value: unknown) => {
  const url = text(value, 500)
  return url && /^https?:\/\//i.test(url) ? url : undefined
}

// Captions and pictures aren't part of the import format; keep them only for saved webs.
function withExtras(web: Web, raw: unknown[], fromExample: boolean): Web {
  const events = web.events.map((event, i): CwEvent => {
    const extra = isObject(raw[i]) ? raw[i] : {}
    const kept: CwEvent = { ...event }
    const label = text(extra.label, 30)
    if (label) kept.label = label
    const picture = typeof extra.picture === 'string' ? pictures[extra.picture] : undefined
    if (picture) {
      kept.image = picture
      const title = text(extra.imageTitle, 160)
      if (title) kept.imageTitle = title
      const credit = webAddress(extra.credit)
      if (credit) kept.credit = credit
    }
    return kept
  })
  return fromExample ? { ...web, events, preset: example.preset } : { ...web, events }
}

// Keep only finite coordinates for events that still exist; drop anything else.
function readPositions(raw: unknown, ids: Set<string>): SavedPositions | undefined {
  if (!isObject(raw)) return undefined
  const result: SavedPositions = {}
  for (const orientation of ['landscape', 'portrait'] as Orientation[]) {
    const entries = raw[orientation]
    if (!isObject(entries)) continue
    const kept: Positions = {}
    for (const [id, at] of Object.entries(entries)) {
      if (ids.has(id) && Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)) kept[id] = [at[0], at[1]]
    }
    if (Object.keys(kept).length) result[orientation] = kept
  }
  return Object.keys(result).length ? result : undefined
}

function readSaved(raw: unknown, fallbackId: string): SavedWeb | null {
  if (!isObject(raw) || !isObject(raw.web)) return null
  const { web } = validateWeb(raw.web)
  if (!web) return null
  const fromExample = raw.fromExample === true
  const full = withExtras(web, Array.isArray(raw.web.events) ? raw.web.events : [], fromExample)
  const ids = new Set(full.events.map(event => event.id))
  const now = new Date().toISOString()
  const saved: SavedWeb = {
    id: text(raw.id, 80) ?? fallbackId,
    web: full,
    selected: typeof raw.selected === 'string' && ids.has(raw.selected) ? raw.selected : full.events[0].id,
    created: text(raw.created, 40) ?? now,
    updated: text(raw.updated, 40) ?? now,
  }
  const positions = readPositions(raw.positions, ids)
  if (positions) saved.positions = positions
  if (fromExample) saved.fromExample = true
  return saved
}

export function loadLibrary(storage: Pick<Storage, 'getItem'> | undefined): Library {
  const empty: Library = { webs: [], current: null }
  try {
    const raw = storage?.getItem(LIBRARY_KEY)
    if (!raw) return migrate(storage)
    const data = JSON.parse(raw)
    if (data?.version !== VERSION || !Array.isArray(data.webs)) return empty
    const webs: SavedWeb[] = []
    const seen = new Set<string>()
    data.webs.forEach((item: unknown, i: number) => {
      const saved = readSaved(item, `web-${i + 1}`)
      if (!saved || seen.has(saved.id)) return
      seen.add(saved.id)
      webs.push(saved)
    })
    const current = webs.some(saved => saved.id === data.current) ? data.current : null
    return { webs, current }
  } catch {
    return empty
  }
}

// A Phase 1 draft becomes the first saved web. The old entry stays as a backup.
function migrate(storage: Pick<Storage, 'getItem'> | undefined): Library {
  try {
    const raw = storage?.getItem(DRAFT_KEY)
    if (!raw) return { webs: [], current: null }
    const data = JSON.parse(raw)
    if (data?.version !== 1) return { webs: [], current: null }
    const saved = readSaved({ ...data, id: 'draft', created: data.savedAt, updated: data.savedAt }, 'draft')
    return saved ? { webs: [saved], current: saved.id } : { webs: [], current: null }
  } catch {
    return { webs: [], current: null }
  }
}
