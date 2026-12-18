import type { Orientation, Positions, SavedPositions } from './layout'
import type { Web } from './model'
import { validateWeb } from './validate'

export const DRAFT_KEY = 'learnhw.causal-web.draft'
const VERSION = 1
const FAILED = 'Couldn’t save in this browser. Your changes will be lost when you leave this page.'

// Positions are optional and only record events the student moved or reflowed.
export interface Draft { web: Web; selected: string; positions?: SavedPositions }

export function browserStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined // blocked by privacy settings
  }
}

// A damaged or outdated draft is ignored rather than shown half-loaded.
export function loadDraft(storage: Pick<Storage, 'getItem'> | undefined): Draft | null {
  try {
    const raw = storage?.getItem(DRAFT_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (data?.version !== VERSION) return null
    const { web } = validateWeb(data.web)
    if (!web) return null
    const selected = web.events.some(event => event.id === data.selected) ? data.selected : web.events[0].id
    const positions = readPositions(data.positions, new Set(web.events.map(event => event.id)))
    return positions ? { web, selected, positions } : { web, selected }
  } catch {
    return null
  }
}

// Keep only finite coordinates for events that still exist; drop anything else.
function readPositions(raw: unknown, ids: Set<string>): SavedPositions | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const result: SavedPositions = {}
  for (const orientation of ['landscape', 'portrait'] as Orientation[]) {
    const entries = (raw as Record<string, unknown>)[orientation]
    if (typeof entries !== 'object' || entries === null) continue
    const kept: Positions = {}
    for (const [id, at] of Object.entries(entries)) {
      if (ids.has(id) && Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)) kept[id] = [at[0], at[1]]
    }
    if (Object.keys(kept).length) result[orientation] = kept
  }
  return Object.keys(result).length ? result : undefined
}

export function saveDraft(storage: Pick<Storage, 'setItem'> | undefined, { web, selected, positions }: Draft): string | null {
  if (!storage) return FAILED
  try {
    storage.setItem(DRAFT_KEY, JSON.stringify({ version: VERSION, savedAt: new Date().toISOString(), selected, web, positions }))
    return null
  } catch {
    return FAILED
  }
}
