import { describe, expect, it } from 'vitest'
import { removeEvent } from './edit'
import { newSavedWeb, type SavedWeb } from './library'
import { example } from './model'
import { UNDO_LIMIT, freshHistory, labels, record, travel } from './undo'

// Apply a change the way the widget does: remember the old state, then save the new one.
function change(saved: SavedWeb, history: ReturnType<typeof freshHistory>, patch: Partial<SavedWeb>, label: string) {
  return { saved: { ...saved, ...patch }, history: record(history, saved, label) }
}

describe('undo and redo', () => {
  const start = newSavedWeb(example, { selected: 'serbia' })

  it('undoing a deletion restores the event and its links together, and redo deletes them again', () => {
    const { web } = removeEvent(start.web, 'serbia')
    let { saved, history } = change(start, freshHistory(start.id), { web, selected: 'mobilization' }, 'delete “War on Serbia”')
    expect(saved.web.links).toHaveLength(13)
    expect(labels(history, saved.id)).toEqual({ undo: 'delete “War on Serbia”', redo: undefined })

    const back = travel(history, saved, 'undo')!
    saved = { ...saved, ...back.state }
    history = back.history
    expect(saved.web.events).toHaveLength(13)
    expect(saved.web.links).toEqual(example.links)
    expect(saved.selected).toBe('serbia')
    expect(labels(history, saved.id)).toEqual({ undo: undefined, redo: 'delete “War on Serbia”' })
    expect(travel(history, saved, 'undo')).toBeNull()

    const again = travel(history, saved, 'redo')!
    expect(again.state.web.links).toHaveLength(13)
    expect(labels(again.history, saved.id).undo).toBe('delete “War on Serbia”')
  })

  it('also undoes moved events', () => {
    const { saved, history } = change(start, freshHistory(start.id), { positions: { landscape: { titanic: [500, 250] } } }, 'move “Titanic sinks”')
    expect(travel(history, saved, 'undo')!.state.positions).toBeUndefined()
  })

  it('a new change clears Redo', () => {
    let { saved, history } = change(start, freshHistory(start.id), { selected: 'a' }, 'one')
    const back = travel(history, saved, 'undo')!
    saved = { ...saved, ...back.state }
    ;({ saved, history } = change(saved, back.history, { selected: 'b' }, 'two'))
    expect(labels(history, saved.id)).toEqual({ undo: 'two', redo: undefined })
  })

  it('keeps history for one web only and caps its length', () => {
    let { saved, history } = change(start, freshHistory(start.id), {}, 'first')
    for (let i = 0; i < UNDO_LIMIT + 10; i++) ({ saved, history } = change(saved, history, {}, `step ${i}`))
    expect(history.past).toHaveLength(UNDO_LIMIT)
    const other = newSavedWeb(example)
    expect(labels(history, other.id)).toEqual({ undo: undefined, redo: undefined })
    expect(travel(history, other, 'undo')).toBeNull()
    expect(record(history, other, 'elsewhere').past).toHaveLength(1)
  })
})
