import type { SavedWeb } from './library'

/* Undo and redo for the open web. Each step stores the whole web, selection
   and moved positions as they were, so deleting an event and undoing brings
   back the event and its links together. History lasts for one visit. */

export type Snapshot = Pick<SavedWeb, 'web' | 'selected' | 'positions'> & { label: string }
export interface History { id: string | null; past: Snapshot[]; future: Snapshot[] }

export const UNDO_LIMIT = 50
export const freshHistory = (id: string | null, past: Snapshot[] = []): History => ({ id, past, future: [] })
export const snapshot = (saved: Pick<SavedWeb, 'web' | 'selected' | 'positions'>, label: string): Snapshot =>
  ({ web: saved.web, selected: saved.selected, positions: saved.positions, label })

// Remember `saved` as it was before a change named `label`. A new change clears Redo.
export function record(history: History, saved: SavedWeb, label: string): History {
  const past = history.id === saved.id ? history.past : []
  return { id: saved.id, past: [...past, snapshot(saved, label)].slice(-UNDO_LIMIT), future: [] }
}

// Step back (undo) or forward (redo). Returns the state to show, or null if there is none.
export function travel(history: History, saved: SavedWeb, direction: 'undo' | 'redo'): { history: History; state: Snapshot } | null {
  if (history.id !== saved.id) return null
  const from = direction === 'undo' ? history.past : history.future
  const state = from.at(-1)
  if (!state) return null
  const current = snapshot(saved, state.label)
  return {
    state,
    history: direction === 'undo'
      ? { id: saved.id, past: from.slice(0, -1), future: [...history.future, current] }
      : { id: saved.id, past: [...history.past, current], future: from.slice(0, -1) },
  }
}

// What Undo and Redo would do, for button labels.
export function labels(history: History, id: string | null) {
  if (!id || history.id !== id) return { undo: undefined, redo: undefined }
  return { undo: history.past.at(-1)?.label, redo: history.future.at(-1)?.label }
}
