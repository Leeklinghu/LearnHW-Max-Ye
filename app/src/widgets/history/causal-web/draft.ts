import type { Web } from './model'
import { validateWeb } from './validate'

export const DRAFT_KEY = 'learnhw.causal-web.draft'
const VERSION = 1
const FAILED = 'Couldn’t save in this browser. Your changes will be lost when you leave this page.'

export interface Draft { web: Web; selected: string }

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
    return { web, selected }
  } catch {
    return null
  }
}

export function saveDraft(storage: Pick<Storage, 'setItem'> | undefined, { web, selected }: Draft): string | null {
  if (!storage) return FAILED
  try {
    storage.setItem(DRAFT_KEY, JSON.stringify({ version: VERSION, savedAt: new Date().toISOString(), selected, web }))
    return null
  } catch {
    return FAILED
  }
}
